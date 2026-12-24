/**
 * Platform console (F2.12): what operators see across every tenant. Not tenant data, so no withTenant:
 * users, memberships, sessions and passkeys are Better Auth tables without row-level security. Every
 * call checks the operator's platform role first (packages/auth/src/permissions.ts, board P20).
 */
import { randomUUID } from "node:crypto";
import { type PlatformRole, platformCan, type platformStatements } from "@cpq-platform/auth/permissions";
import { type Db, schema } from "@cpq-platform/db";
import { and, asc, count, desc, eq, gt, ilike, inArray, isNotNull, max, ne, or, type SQL, sql } from "drizzle-orm";
import { ServiceError } from "./context.ts";
import { platformAuditService } from "./platform-audit.ts";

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

/** Board P17: one person, their tenants, how they sign in and where they are signed in now. */
export interface PlatformUserDetail {
  id: string;
  name: string;
  email: string;
  platformRole: PlatformRole | null;
  banned: boolean;
  banReason: string | null;
  /** When the block ends by itself; null while it lasts until someone lifts it. */
  banExpires: Date | null;
  createdAt: Date;
  tenants: { id: string; name: string; role: string; since: Date }[];
  passkeys: string[];
  sessions: { id: string; userAgent: string | null; ipAddress: string | null; lastSeenAt: Date }[];
}

export interface PlatformUserCounts {
  users: number;
  tenants: number;
  operators: number;
  activeSessions: number;
  banned: number;
}

const roles: PlatformRole[] = ["platform-owner", "platform-admin", "support", "platform-viewer"];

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
  /** Board P20: how many people hold each platform role. */
  async roleCounts(db: Db, ctx: PlatformContext): Promise<Record<string, number>> {
    assertPlatform(ctx, { user: ["list"] });
    const rows = await db.select({ role: user.role, n: count() }).from(user).where(isOperator).groupBy(user.role);
    const out: Record<string, number> = {};
    for (const r of rows) for (const role of (r.role ?? "").split(",")) out[role] = (out[role] ?? 0) + Number(r.n);
    return out;
  },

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

  /** Board P17. */
  async get(db: Db, ctx: PlatformContext, id: string, now = new Date()): Promise<PlatformUserDetail> {
    assertPlatform(ctx, { user: ["get"] });
    const [u] = await db.select().from(user).where(eq(user.id, id));
    if (!u) throw new ServiceError("not_found", `no user ${id}`);
    const [tenants, keys, sessions] = await Promise.all([
      db
        .select({ id: organization.id, name: organization.name, role: member.role, since: member.createdAt })
        .from(member)
        .innerJoin(organization, eq(organization.id, member.organizationId))
        .where(eq(member.userId, id))
        .orderBy(asc(member.createdAt)),
      db.select({ name: passkey.name }).from(passkey).where(eq(passkey.userId, id)).orderBy(asc(passkey.createdAt)),
      db
        .select({
          id: session.id,
          userAgent: session.userAgent,
          ipAddress: session.ipAddress,
          lastSeenAt: session.updatedAt,
        })
        .from(session)
        .where(and(eq(session.userId, id), gt(session.expiresAt, now)))
        .orderBy(desc(session.updatedAt)),
    ]);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      platformRole: platformRoleOf(u.role),
      banned: u.banned === true,
      banReason: u.banReason ?? null,
      banExpires: u.banExpires ?? null,
      createdAt: u.createdAt,
      tenants,
      passkeys: keys.map((k, i) => k.name || `Passkey ${i + 1}`),
      sessions,
    };
  },

  /**
   * Board P18: the person can't sign in to any tenant and every session of theirs closes now. Their work stays in
   * the tenants. `days` empty: until someone lifts the block.
   */
  async ban(
    db: Db,
    ctx: PlatformContext,
    id: string,
    input: { reason: string; days?: number | null },
    now = new Date(),
  ) {
    assertPlatform(ctx, { user: ["ban"] });
    const reason = input.reason.trim();
    if (!reason) throw new ServiceError("invalid", "a block needs a reason", { field: "reason" });
    if (id === ctx.userId) throw new ServiceError("conflict", "an operator can't block themselves");
    const [u] = await db.select({ role: user.role }).from(user).where(eq(user.id, id));
    if (!u) throw new ServiceError("not_found", `no user ${id}`);
    if (platformRoleOf(u.role) === "platform-owner")
      throw new ServiceError("forbidden", "a platform owner can't be blocked");
    const expires = input.days ? new Date(now.getTime() + input.days * 86_400_000) : null;
    await db.transaction(async (tx) => {
      await tx.update(user).set({ banned: true, banReason: reason, banExpires: expires }).where(eq(user.id, id));
      await tx.delete(session).where(eq(session.userId, id));
      await platformAuditService.record(
        tx,
        { actorId: ctx.userId, action: "user.ban", targetUserId: id, reason, details: { days: input.days ?? null } },
        now,
      );
    });
  },

  /** Board P17 (blocked): the person can sign in again; nothing else changes. */
  async unban(db: Db, ctx: PlatformContext, id: string) {
    assertPlatform(ctx, { user: ["ban"] });
    const [u] = await db
      .update(user)
      .set({ banned: false, banReason: null, banExpires: null })
      .where(eq(user.id, id))
      .returning({ id: user.id });
    if (!u) throw new ServiceError("not_found", `no user ${id}`);
    await platformAuditService.record(db, { actorId: ctx.userId, action: "user.unban", targetUserId: id });
  },

  /** Board P17: closes one session of the person's, or all of them. */
  async revokeSessions(db: Db, ctx: PlatformContext, id: string, sessionId?: string) {
    assertPlatform(ctx, { session: ["revoke"] });
    const closed = await db
      .delete(session)
      .where(and(eq(session.userId, id), sessionId ? eq(session.id, sessionId) : undefined))
      .returning({ id: session.id });
    if (sessionId && closed.length === 0) throw new ServiceError("not_found", `no session ${sessionId}`);
    if (closed.length > 0)
      await platformAuditService.record(db, {
        actorId: ctx.userId,
        action: "session.revoke",
        targetUserId: id,
        details: { sessions: closed.length },
      });
    return closed.length;
  },

  /**
   * Board P10 «Invita operatore»: the platform role for whoever holds this address. Someone new gets an account with
   * nothing in it but the address, and proves it is theirs with the code of their first sign-in.
   */
  async inviteOperator(
    db: Db,
    ctx: PlatformContext,
    input: { email: string; role: PlatformRole },
  ): Promise<{ id: string; isNew: boolean }> {
    assertPlatform(ctx, { operator: ["manage"] });
    const address = String(input.email ?? "")
      .trim()
      .toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 254)
      throw new ServiceError("invalid", "not an email address", { field: "email" });
    if (input.role === "user" || !roles.includes(input.role))
      throw new ServiceError("invalid", `no platform role ${input.role}`, { field: "role" });
    return db.transaction(async (tx) => {
      const fresh = randomUUID();
      const [made] = await tx
        .insert(user)
        .values({ id: fresh, name: "", email: address, emailVerified: false, role: input.role })
        .onConflictDoNothing({ target: user.email })
        .returning({ id: user.id });
      const [found] = made
        ? [{ id: made.id, role: "user" as string | null, banned: false as boolean | null }]
        : await tx
            .select({ id: user.id, role: user.role, banned: user.banned })
            .from(user)
            .where(eq(user.email, address))
            .for("update");
      if (!found) throw new ServiceError("conflict", "the address is taken");
      if (found.banned) throw new ServiceError("conflict", "this person is blocked", { field: "email" });
      if (platformRoleOf(found.role)) throw new ServiceError("conflict", "already an operator", { field: "email" });
      if (!made) await tx.update(user).set({ role: input.role }).where(eq(user.id, found.id));
      await platformAuditService.record(tx, {
        actorId: ctx.userId,
        action: "operator.invite",
        targetUserId: found.id,
        details: { role: input.role },
      });
      return { id: found.id, isNew: made !== undefined };
    });
  },

  /** Board P17: the platform role, or none (a tenant's user). The platform always keeps one owner (board P20). */
  async setRole(db: Db, ctx: PlatformContext, id: string, role: PlatformRole | null) {
    assertPlatform(ctx, { user: ["set-role"] });
    if (role !== null && !roles.includes(role)) throw new ServiceError("invalid", `no platform role ${role}`);
    const [u] = await db.select({ role: user.role }).from(user).where(eq(user.id, id));
    if (!u) throw new ServiceError("not_found", `no user ${id}`);
    if (platformRoleOf(u.role) === "platform-owner" && role !== "platform-owner") {
      const [owners] = await db.select({ n: count() }).from(user).where(eq(user.role, "platform-owner"));
      if (Number(owners?.n ?? 0) <= 1) throw new ServiceError("conflict", "the platform keeps at least one owner");
    }
    await db
      .update(user)
      .set({ role: role ?? "user" })
      .where(eq(user.id, id));
    await platformAuditService.record(db, {
      actorId: ctx.userId,
      action: "user.role",
      targetUserId: id,
      details: { from: platformRoleOf(u.role), to: role },
    });
  },
};
