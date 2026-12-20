/**
 * Platform console (F2.12): what operators see across every tenant. Not tenant data, so no withTenant:
 * users, memberships, sessions and passkeys are Better Auth tables without row-level security. Every
 * call checks the operator's platform role first (packages/auth/src/permissions.ts, board P20).
 */
import { type PlatformRole, platformCan, type platformStatements } from "@cpq-platform/auth/permissions";
import { type Db, schema } from "@cpq-platform/db";
import { and, count, eq, gt, ilike, inArray, isNotNull, max, ne, or, type SQL, sql } from "drizzle-orm";
import { ServiceError } from "./context.ts";

const { member, organization, passkey, session, user } = schema;

/** The operator acting in the console, built from the Better Auth session, never from request input. */
export interface PlatformContext {
  userId: string;
  role: string | null;
}

type PlatformPermissions = { [K in keyof typeof platformStatements]?: (typeof platformStatements)[K][number][] };

export function assertPlatform(ctx: PlatformContext, permissions: PlatformPermissions) {
  if (!platformCan(ctx.role, permissions))
    throw new ServiceError("forbidden", `platform role ${ctx.role ?? "user"} cannot ${JSON.stringify(permissions)}`);
}

export type PlatformUserFilter = "all" | "operators" | "banned";

export interface PlatformUserRow {
  id: string;
  name: string;
  email: string;
  /** The platform role, or null for a tenant user. */
  platformRole: PlatformRole | null;
  banned: boolean;
  tenants: { id: string; name: string; role: string }[];
  passkeys: number;
  lastSeenAt: Date | null;
}

export interface PlatformUserCounts {
  users: number;
  tenants: number;
  operators: number;
  activeSessions: number;
  banned: number;
}

const isOperator = and(isNotNull(user.role), ne(user.role, "user")) as SQL;
const isBanned = eq(user.banned, true);

function platformRoleOf(role: string | null): PlatformRole | null {
  const first = (role ?? "").split(",").find((r) => r && r !== "user");
  return (first as PlatformRole | undefined) ?? null;
}

export const platformUserService = {
  /** Board P16: every user of every tenant, newest activity first. */
  async list(
    db: Db,
    ctx: PlatformContext,
    opts: { query?: string; filter?: PlatformUserFilter; organizationId?: string; limit?: number } = {},
  ): Promise<PlatformUserRow[]> {
    assertPlatform(ctx, { user: ["list"] });
    const where: SQL[] = [];
    const q = opts.query?.trim();
    if (q) where.push(or(ilike(user.name, `%${q}%`), ilike(user.email, `%${q}%`)) as SQL);
    if (opts.filter === "operators") where.push(isOperator);
    if (opts.filter === "banned") where.push(isBanned);
    if (opts.organizationId)
      where.push(
        inArray(
          user.id,
          db.select({ id: member.userId }).from(member).where(eq(member.organizationId, opts.organizationId)),
        ),
      );

    const lastSeen = db
      .select({ userId: session.userId, at: max(session.updatedAt).as("at") })
      .from(session)
      .groupBy(session.userId)
      .as("last_seen");
    const users = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        banned: user.banned,
        lastSeenAt: lastSeen.at,
      })
      .from(user)
      .leftJoin(lastSeen, eq(lastSeen.userId, user.id))
      .where(where.length ? and(...where) : undefined)
      .orderBy(sql`${lastSeen.at} desc nulls last`, user.email)
      .limit(opts.limit ?? 200);
    if (users.length === 0) return [];

    const ids = users.map((u) => u.id);
    const [memberships, keys] = await Promise.all([
      db
        .select({ userId: member.userId, id: organization.id, name: organization.name, role: member.role })
        .from(member)
        .innerJoin(organization, eq(organization.id, member.organizationId))
        .where(inArray(member.userId, ids))
        .orderBy(member.createdAt),
      db
        .select({ userId: passkey.userId, n: count() })
        .from(passkey)
        .where(inArray(passkey.userId, ids))
        .groupBy(passkey.userId),
    ]);
    return users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      platformRole: platformRoleOf(u.role),
      banned: u.banned === true,
      tenants: memberships.filter((m) => m.userId === u.id).map(({ id, name, role }) => ({ id, name, role })),
      passkeys: Number(keys.find((k) => k.userId === u.id)?.n ?? 0),
      lastSeenAt: u.lastSeenAt ? new Date(u.lastSeenAt) : null,
    }));
  },

  /** Board P16's four figures. */
  async counts(db: Db, ctx: PlatformContext, now = new Date()): Promise<PlatformUserCounts> {
    assertPlatform(ctx, { user: ["list"] });
    const [[users], [tenants], [operators], [banned], [sessions]] = await Promise.all([
      db.select({ n: count() }).from(user),
      db.select({ n: count() }).from(organization),
      db.select({ n: count() }).from(user).where(isOperator),
      db.select({ n: count() }).from(user).where(isBanned),
      db.select({ n: count() }).from(session).where(gt(session.expiresAt, now)),
    ]);
    return {
      users: Number(users?.n ?? 0),
      tenants: Number(tenants?.n ?? 0),
      operators: Number(operators?.n ?? 0),
      banned: Number(banned?.n ?? 0),
      activeSessions: Number(sessions?.n ?? 0),
    };
  },
};
