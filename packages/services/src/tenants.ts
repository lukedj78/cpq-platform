/**
 * Tenants in the platform console (F2.12, boards P1-P3): every organization with its plan, status, members,
 * published products, last activity and packs. Outside any tenant: the console reads counts and the platform's
 * own rows, never a tenant's data. Every call checks the operator's platform role first.
 */
import { type Db, schema, type TenantPlan, type TenantStatus, withTenant } from "@cpq-platform/db";
import { asc, count, eq, sql } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { type CapabilityState, capabilityRegistry, savedCapabilities } from "./capabilities.ts";
import { ServiceError } from "./context.ts";
import { packsByTenant } from "./packs.ts";
import { assertPlatform, type PlatformContext } from "./platform.ts";
import { platformAuditService } from "./platform-audit.ts";

const { invitation, member, organization, organizationCapabilities, tenantProfiles, user } = schema;

const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const TRIAL_DAYS = 30;

export interface NewTenant {
  name: string;
  slug: string;
  ownerEmail: string;
  plan: string;
  /** The industry pack offered first to the owner; null for none. */
  packId: string | null;
  trial: boolean;
}

export const tenantPlans: readonly TenantPlan[] = ["starter", "professional", "enterprise"];
export const tenantStatuses: readonly TenantStatus[] = ["trial", "active", "suspended"];
export type TenantFilter = "all" | "trial" | "suspended";

export interface TenantRow {
  id: string;
  name: string;
  slug: string;
  plan: TenantPlan;
  status: TenantStatus;
  trialEndsAt: Date | null;
  members: number;
  products: number;
  lastActivityAt: Date | null;
  packs: { id: string; name: string }[];
  createdAt: Date;
}

export interface TenantCounts {
  all: number;
  active: number;
  trial: number;
  suspended: number;
  users: number;
  products: number;
}

export interface TenantDetail extends TenantRow {
  region: string;
  suspendedReason: string | null;
  capabilities: CapabilityState[];
  people: { userId: string; name: string; email: string; role: string; since: Date }[];
}

/** A tenant with no profile row: what every organization was before the console managed them. */
const noProfile = {
  plan: "starter" as TenantPlan,
  status: "active" as TenantStatus,
  trialEndsAt: null,
  region: "eu-central",
  suspendedReason: null,
};

async function usage(db: Db): Promise<Map<string, { products: number; lastActivityAt: Date | null }>> {
  // node-postgres and PGlite both answer with { rows }.
  const res = (await db.execute(sql`select * from tenant_usage()`)) as unknown as {
    rows: { organization_id: string; products: string | number; last_activity_at: string | Date | null }[];
  };
  return new Map(
    res.rows.map((r) => [
      r.organization_id,
      { products: Number(r.products), lastActivityAt: r.last_activity_at ? new Date(r.last_activity_at) : null },
    ]),
  );
}

/** A trial whose end has passed reads as active: the platform has not suspended it. */
function statusOf(p: { status: TenantStatus; trialEndsAt: Date | null }, now: Date): TenantStatus {
  return p.status === "trial" && p.trialEndsAt && p.trialEndsAt <= now ? "active" : p.status;
}

async function rows(db: Db, now: Date): Promise<TenantRow[]> {
  const [orgs, profiles, members, used, packs] = await Promise.all([
    db
      .select({
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
        createdAt: organization.createdAt,
      })
      .from(organization)
      .orderBy(asc(organization.createdAt), asc(organization.name)),
    db.select().from(tenantProfiles),
    db.select({ organizationId: member.organizationId, n: count() }).from(member).groupBy(member.organizationId),
    usage(db),
    packsByTenant(db),
  ]);
  const profileOf = new Map(profiles.map((p) => [p.organizationId, p]));
  const membersOf = new Map(members.map((m) => [m.organizationId, Number(m.n)]));
  return orgs.map((o) => {
    const p = profileOf.get(o.id) ?? noProfile;
    return {
      ...o,
      plan: p.plan,
      status: statusOf(p, now),
      trialEndsAt: p.status === "trial" ? p.trialEndsAt : null,
      members: membersOf.get(o.id) ?? 0,
      products: used.get(o.id)?.products ?? 0,
      lastActivityAt: used.get(o.id)?.lastActivityAt ?? null,
      packs: packs.get(o.id) ?? [],
    };
  });
}

export const tenantService = {
  /**
   * Board P3: a new organization for a customer, its profile, and the owner's invitation. The invitation is a
   * Better Auth row like a tenant's own; the caller sends the email (it has the app's address and the template).
   * The functions start from the defaults; the console changes them afterwards (P2).
   */
  async create(
    db: Db,
    ctx: PlatformContext,
    input: NewTenant,
    opts: {
      inviteDays: number;
      packIds: string[];
      now?: Date;
      /** Board P25: how long the trial lasts and which functions the tenant starts with. */
      trialDays?: number;
      capabilities?: Partial<Record<string, boolean>>;
    },
  ): Promise<{ organizationId: string; invitationId: string; expiresAt: Date }> {
    assertPlatform(ctx, { tenant: ["create"] });
    const now = opts.now ?? new Date();
    const name = input.name.trim();
    if (name.length < 2 || name.length > 120)
      throw new ServiceError("invalid", "the name is required", { field: "name" });
    const slug = input.slug.trim().toLowerCase();
    if (!SLUG.test(slug)) throw new ServiceError("invalid", "the address is not valid", { field: "slug" });
    const email = input.ownerEmail.trim().toLowerCase();
    if (!EMAIL.test(email) || email.length > 254)
      throw new ServiceError("invalid", "the owner's email is not valid", { field: "ownerEmail" });
    if (!tenantPlans.includes(input.plan as TenantPlan))
      throw new ServiceError("invalid", `no plan ${input.plan}`, { field: "plan" });
    if (input.packId !== null && !opts.packIds.includes(input.packId))
      throw new ServiceError("invalid", `no pack ${input.packId}`, { field: "packId" });
    const [taken] = await db.select({ id: organization.id }).from(organization).where(eq(organization.slug, slug));
    if (taken) throw new ServiceError("conflict", "the address is taken", { field: "slug" });

    const organizationId = crypto.randomUUID();
    const invitationId = crypto.randomUUID();
    const expiresAt = new Date(now.getTime() + opts.inviteDays * 86_400_000);
    const trialEndsAt = input.trial ? new Date(now.getTime() + (opts.trialDays || TRIAL_DAYS) * 86_400_000) : null;
    await db.transaction(async (tx) => {
      await tx.insert(organization).values({ id: organizationId, name, slug, createdAt: now });
      await tx.insert(tenantProfiles).values({
        organizationId,
        plan: input.plan as TenantPlan,
        status: input.trial ? "trial" : "active",
        trialEndsAt,
        packId: input.packId,
        updatedBy: ctx.userId,
        updatedAt: now,
      });
      // Only what differs from the registry's default is a choice to keep: the rest reads as the default.
      const chosen = capabilityRegistry.flatMap((c) => {
        const enabled = opts.capabilities?.[c.key];
        return typeof enabled === "boolean" && enabled !== c.default ? [[c.key, enabled] as const] : [];
      });
      if (chosen.length)
        await tx.insert(organizationCapabilities).values(
          chosen.map(([capability, enabled]) => ({
            organizationId,
            capability,
            enabled,
            updatedBy: ctx.userId,
            updatedAt: now,
          })),
        );
      await tx.insert(invitation).values({
        id: invitationId,
        organizationId,
        email,
        role: "owner",
        status: "pending",
        expiresAt,
        createdAt: now,
        inviterId: ctx.userId,
      });
      await platformAuditService.record(
        tx,
        {
          actorId: ctx.userId,
          action: "tenant.create",
          organizationId,
          details: { plan: input.plan, trial: input.trial, packId: input.packId },
        },
        now,
      );
    });
    await withTenant(db, { organizationId }, (tx) =>
      recordAudit(
        tx,
        { organizationId, userId: ctx.userId, role: "sales", channel: "ui" },
        {
          action: "member.invited",
          channel: "platform",
          subject: { type: "member", label: email },
          details: { role: "owner" },
        },
      ),
    );
    return { organizationId, invitationId, expiresAt };
  },

  /** Board P1: every tenant, oldest first; filtered by status and by a text in its name or address. */
  async list(
    db: Db,
    ctx: PlatformContext,
    opts: { query?: string; filter?: TenantFilter; now?: Date } = {},
  ): Promise<{ rows: TenantRow[]; counts: TenantCounts }> {
    assertPlatform(ctx, { tenant: ["read"] });
    const now = opts.now ?? new Date();
    const all = await rows(db, now);
    const [users] = await db.select({ n: count() }).from(user);
    const counts: TenantCounts = {
      all: all.length,
      active: all.filter((t) => t.status === "active").length,
      trial: all.filter((t) => t.status === "trial").length,
      suspended: all.filter((t) => t.status === "suspended").length,
      users: Number(users?.n ?? 0),
      products: all.reduce((s, t) => s + t.products, 0),
    };
    const q = opts.query?.trim().toLowerCase();
    const filter = opts.filter ?? "all";
    return {
      rows: all.filter(
        (t) =>
          (filter === "all" || t.status === filter) &&
          (!q || t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q)),
      ),
      counts,
    };
  },

  /** Board P2: one tenant, with its functions and its people. */
  async get(db: Db, ctx: PlatformContext, organizationId: string, now = new Date()): Promise<TenantDetail> {
    assertPlatform(ctx, { tenant: ["read"] });
    const found = (await rows(db, now)).find((t) => t.id === organizationId);
    if (!found) throw new ServiceError("not_found", `no organization ${organizationId}`);
    const [profile] = await db.select().from(tenantProfiles).where(eq(tenantProfiles.organizationId, organizationId));
    const people = await db
      .select({ userId: user.id, name: user.name, email: user.email, role: member.role, since: member.createdAt })
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(eq(member.organizationId, organizationId))
      .orderBy(asc(member.createdAt));
    return {
      ...found,
      region: profile?.region ?? noProfile.region,
      suspendedReason: profile?.status === "suspended" ? profile.suspendedReason : null,
      capabilities: (await savedCapabilities(db, [organizationId])).get(organizationId) ?? [],
      people,
    };
  },

  /**
   * Board P2: plan, trial, suspension. Suspending needs a reason the customer can read and the `suspend`
   * permission; the change lands in the platform's register and in the tenant's.
   */
  async update(
    db: Db,
    ctx: PlatformContext,
    organizationId: string,
    input: { plan?: string; status?: string; trialEndsAt?: Date | null; reason?: string | null },
    now = new Date(),
  ): Promise<TenantDetail> {
    assertPlatform(ctx, { tenant: ["update"] });
    const current = await this.get(db, ctx, organizationId, now);
    const plan = input.plan ?? current.plan;
    if (!tenantPlans.includes(plan as TenantPlan))
      throw new ServiceError("invalid", `no plan ${plan}`, { field: "plan" });
    const status = input.status ?? current.status;
    if (!tenantStatuses.includes(status as TenantStatus))
      throw new ServiceError("invalid", `no status ${status}`, { field: "status" });
    if ((status === "suspended") !== (current.status === "suspended")) assertPlatform(ctx, { tenant: ["suspend"] });
    const reason = input.reason?.trim() || null;
    if (status === "suspended" && !reason && current.status !== "suspended")
      throw new ServiceError("invalid", "suspending a tenant needs a reason", { field: "reason" });
    if (reason && reason.length > 500) throw new ServiceError("invalid", "the reason is too long", { field: "reason" });
    const trialEndsAt = status === "trial" ? (input.trialEndsAt ?? current.trialEndsAt) : null;
    if (status === "trial" && !trialEndsAt)
      throw new ServiceError("invalid", "a trial needs its end", { field: "trialEndsAt" });

    const values = {
      plan: plan as TenantPlan,
      status: status as TenantStatus,
      trialEndsAt,
      suspendedReason: status === "suspended" ? (reason ?? current.suspendedReason) : null,
      updatedBy: ctx.userId,
      updatedAt: now,
    };
    const changed = (["plan", "status", "trialEndsAt"] as const).filter(
      (k) => String(values[k] ?? "") !== String(current[k] ?? ""),
    );
    if (changed.length === 0) return current;
    await db
      .insert(tenantProfiles)
      .values({ organizationId, region: current.region, ...values })
      .onConflictDoUpdate({ target: tenantProfiles.organizationId, set: values });
    const details = {
      fields: changed,
      plan: values.plan,
      status: values.status,
      ...(values.trialEndsAt ? { trialEndsAt: values.trialEndsAt.toISOString() } : {}),
    };
    await platformAuditService.record(
      db,
      { actorId: ctx.userId, action: "tenant.update", organizationId, reason, details },
      now,
    );
    await withTenant(db, { organizationId }, (tx) =>
      recordAudit(
        tx,
        { organizationId, userId: ctx.userId, role: "sales", channel: "ui" },
        {
          action: "tenant.changed",
          channel: "platform",
          subject: { type: "organization", id: organizationId, label: current.name },
          details: reason ? { ...details, reason } : details,
        },
      ),
    );
    return this.get(db, ctx, organizationId, now);
  },
};

/**
 * Whether the tenant may work (F2.12.2): read inside the tenant, which sees its own profile row. A suspended
 * tenant's people see a notice instead of the app; the reason is the one the operator wrote for them.
 */
export async function tenantStanding(
  db: Db,
  organizationId: string,
  now = new Date(),
): Promise<{ status: TenantStatus; reason: string | null; trialEndsAt: Date | null; packId: string | null }> {
  const [p] = await withTenant(db, { organizationId }, (tx) =>
    tx.select().from(tenantProfiles).where(eq(tenantProfiles.organizationId, organizationId)),
  );
  if (!p) return { status: "active", reason: null, trialEndsAt: null, packId: null };
  const status = statusOf(p, now);
  return {
    status,
    reason: status === "suspended" ? p.suspendedReason : null,
    trialEndsAt: status === "trial" ? p.trialEndsAt : null,
    packId: p.packId,
  };
}
