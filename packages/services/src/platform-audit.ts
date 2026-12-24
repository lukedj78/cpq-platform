/**
 * The platform's register and support access (boards P19, Z13). Every console action on a person lands in
 * platform_audit_log, append-only, with who did it and why. An operator enters a tenant user's account only with
 * a reason, for a set time, read-only unless their role may change users.
 */
import { platformCan } from "@cpq-platform/auth/permissions";
import { securityDefaults } from "@cpq-platform/auth/security";
import { type Db, type PlatformAuditAction, schema, type Tx, withTenant } from "@cpq-platform/db";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { recordAudit } from "./audit.ts";
import { ServiceError } from "./context.ts";
import { tellByEmail } from "./notice-events.ts";
import { personLabel } from "./people.ts";
import { assertPlatform, type PlatformContext } from "./platform.ts";

const { member, organization, platformAuditLog, platformSettings, session, user } = schema;

export type ImpersonationMode = "read" | "full";
/** Board P19's durations; board P22's setting caps them (an hour unless saved otherwise). */
export const impersonationMinutes = [15, 30, 60] as const;
export type ImpersonationMinutes = (typeof impersonationMinutes)[number];

export interface ImpersonationInput {
  reason: string;
  minutes: number;
  mode: ImpersonationMode;
  /** The tenant to enter (board P2's «Accedi come supporto»); the person's first one when not given. */
  organizationId?: string;
}

/** Board Z13: what the banner says while an operator uses someone's account. */
export interface Impersonation {
  sessionId: string;
  operatorId: string;
  userId: string;
  organizationId: string | null;
  reason: string;
  mode: ImpersonationMode;
  expiresAt: Date;
}

export interface AuditEntry {
  id: string;
  at: Date;
  actorId: string;
  actorName: string | null;
  action: PlatformAuditAction;
  targetUserId: string | null;
  organizationId: string | null;
  reason: string | null;
  details: Record<string, unknown>;
}

export interface PlatformAuditRow extends AuditEntry {
  targetName: string | null;
  organizationName: string | null;
}

/** The ticket a reason names ("Ticket #491: …" → "491"), for the banner; null when it names none. */
export function ticketOf(reason: string): string | null {
  return /(?:ticket|#)\s*#?(\d+)/i.exec(reason)?.[1] ?? null;
}

async function firstOrganization(db: Db, userId: string) {
  const [m] = await db
    .select({ organizationId: member.organizationId })
    .from(member)
    .where(eq(member.userId, userId))
    .orderBy(asc(member.createdAt))
    .limit(1);
  return m?.organizationId ?? null;
}

export const platformAuditService = {
  /** Appends one entry. Called by the console's services after the change they record. */
  async record(
    db: Db | Tx,
    entry: {
      actorId: string;
      action: PlatformAuditAction;
      targetUserId?: string | null;
      organizationId?: string | null;
      sessionId?: string | null;
      reason?: string | null;
      details?: Record<string, unknown>;
    },
    now = new Date(),
  ) {
    await db.insert(platformAuditLog).values({
      at: now,
      actorId: entry.actorId,
      action: entry.action,
      targetUserId: entry.targetUserId ?? null,
      touchedOrganizationId: entry.organizationId ?? null,
      sessionId: entry.sessionId ?? null,
      reason: entry.reason ?? null,
      details: entry.details ?? {},
    });
  },

  /** Board P8: everything the operators did, newest first; `before` (the last entry's `cursor`) for the next page. */
  async list(
    db: Db,
    ctx: PlatformContext,
    opts: { limit?: number; before?: string; exporting?: boolean } = {},
  ): Promise<{ rows: PlatformAuditRow[]; next: string | null }> {
    assertPlatform(ctx, { platformAudit: [opts.exporting ? "export" : "read"] });
    const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
    const [at, id] = (opts.before ?? "").split("_");
    // The timestamp as the database writes it: a Date would drop its microseconds and skip the entries beside it.
    const stamp = sql<string>`to_char(${platformAuditLog.at} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
    const target = alias(user, "target");
    const rows = await db
      .select({
        id: platformAuditLog.id,
        at: platformAuditLog.at,
        stamp,
        actorId: platformAuditLog.actorId,
        actorName: personLabel,
        action: platformAuditLog.action,
        targetUserId: platformAuditLog.targetUserId,
        targetName: sql<string | null>`coalesce(nullif(trim(${target.name}), ''), ${target.email})`,
        organizationId: platformAuditLog.touchedOrganizationId,
        organizationName: organization.name,
        reason: platformAuditLog.reason,
        details: platformAuditLog.details,
      })
      .from(platformAuditLog)
      .leftJoin(user, eq(user.id, platformAuditLog.actorId))
      .leftJoin(target, eq(target.id, platformAuditLog.targetUserId))
      .leftJoin(organization, eq(organization.id, platformAuditLog.touchedOrganizationId))
      .where(
        at && id && !Number.isNaN(Date.parse(at))
          ? sql`(${platformAuditLog.at}, ${platformAuditLog.id}) < (${at}::timestamptz, ${id})`
          : undefined,
      )
      .orderBy(desc(platformAuditLog.at), desc(platformAuditLog.id))
      .limit(limit + 1);
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    return {
      rows: page.map((r) => ({ ...r, actorName: r.actorName ?? null })),
      next: rows.length > limit && last ? `${last.stamp}_${last.id}` : null,
    };
  },

  /** Board P17 "Registro": what the platform did to one person, newest first. */
  async forUser(db: Db, ctx: PlatformContext, userId: string, limit = 50): Promise<AuditEntry[]> {
    assertPlatform(ctx, { platformAudit: ["read"] });
    const rows = await db
      .select({
        id: platformAuditLog.id,
        at: platformAuditLog.at,
        actorId: platformAuditLog.actorId,
        actorName: user.name,
        action: platformAuditLog.action,
        targetUserId: platformAuditLog.targetUserId,
        organizationId: platformAuditLog.touchedOrganizationId,
        reason: platformAuditLog.reason,
        details: platformAuditLog.details,
      })
      .from(platformAuditLog)
      .leftJoin(user, eq(user.id, platformAuditLog.actorId))
      .where(eq(platformAuditLog.targetUserId, userId))
      .orderBy(desc(platformAuditLog.at))
      .limit(limit);
    return rows.map((r) => ({ ...r, actorName: r.actorName ?? null }));
  },
};

/** Board P4: one support access, as the list shows it. */
export interface SupportAccessRow {
  id: string;
  at: Date;
  operatorName: string | null;
  organizationId: string | null;
  organizationName: string | null;
  reason: string | null;
  minutes: number | null;
  mode: ImpersonationMode | null;
}

export const platformSupportService = {
  /** Board P4: every support access an operator opened into a tenant, newest first. */
  async list(db: Db, ctx: PlatformContext, limit = 100): Promise<SupportAccessRow[]> {
    assertPlatform(ctx, { platformAudit: ["read"] });
    const rows = await db
      .select({
        id: platformAuditLog.id,
        at: platformAuditLog.at,
        operatorName: user.name,
        operatorEmail: user.email,
        organizationId: platformAuditLog.touchedOrganizationId,
        organizationName: organization.name,
        reason: platformAuditLog.reason,
        details: platformAuditLog.details,
      })
      .from(platformAuditLog)
      .leftJoin(user, eq(user.id, platformAuditLog.actorId))
      .leftJoin(organization, eq(organization.id, platformAuditLog.touchedOrganizationId))
      .where(eq(platformAuditLog.action, "impersonation.start"))
      .orderBy(desc(platformAuditLog.at))
      .limit(limit);
    return rows.map((r) => ({
      id: r.id,
      at: r.at,
      operatorName: r.operatorName || r.operatorEmail || null,
      organizationId: r.organizationId,
      organizationName: r.organizationName ?? null,
      reason: r.reason,
      minutes: typeof r.details.minutes === "number" ? r.details.minutes : null,
      mode: r.details.mode === "read" || r.details.mode === "full" ? r.details.mode : null,
    }));
  },
};

export const platformImpersonationService = {
  /**
   * Board P19: checks the request, lets `open` start the session (Better Auth's impersonateUser), then gives the
   * session its duration and the person's tenant and records it. Read-only unless the operator may change users.
   */
  async start(
    db: Db,
    ctx: PlatformContext,
    userId: string,
    input: ImpersonationInput,
    open: () => Promise<{ sessionId: string }>,
    now = new Date(),
  ): Promise<Impersonation> {
    assertPlatform(ctx, { user: ["impersonate"] });
    const reason = input.reason.trim();
    if (!reason) throw new ServiceError("invalid", "support access needs a reason", { field: "reason" });
    if (!impersonationMinutes.includes(input.minutes as ImpersonationMinutes))
      throw new ServiceError("invalid", `support access lasts ${impersonationMinutes.join(", ")} minutes`, {
        field: "minutes",
      });
    const [saved] = await db
      .select({ values: platformSettings.values })
      .from(platformSettings)
      .where(eq(platformSettings.section, "security"));
    const longest = Number(saved?.values.supportMinutes ?? securityDefaults.supportMinutes);
    if (input.minutes > longest)
      throw new ServiceError("invalid", `support access lasts at most ${longest} minutes`, { field: "minutes" });
    if (input.mode !== "read" && input.mode !== "full")
      throw new ServiceError("invalid", `no access mode ${input.mode}`, { field: "mode" });
    if (input.mode === "full" && !platformCan(ctx.role, { user: ["update"] }))
      throw new ServiceError("forbidden", `platform role ${ctx.role ?? "user"} enters read-only`);
    if (userId === ctx.userId) throw new ServiceError("conflict", "an operator can't enter their own account");
    const [u] = await db.select({ role: user.role, banned: user.banned }).from(user).where(eq(user.id, userId));
    if (!u) throw new ServiceError("not_found", `no user ${userId}`);
    if (u.role && u.role !== "user") throw new ServiceError("forbidden", "an operator's account can't be entered");
    if (u.banned) throw new ServiceError("conflict", "a blocked user's account can't be entered");
    let organizationId = await firstOrganization(db, userId);
    if (input.organizationId) {
      const [m] = await db
        .select({ id: member.id })
        .from(member)
        .where(and(eq(member.userId, userId), eq(member.organizationId, input.organizationId)));
      if (!m) throw new ServiceError("invalid", "the person is not in that tenant", { field: "organizationId" });
      organizationId = input.organizationId;
    }
    const { sessionId } = await open();
    const expiresAt = new Date(now.getTime() + input.minutes * 60_000);
    await db
      .update(session)
      .set({
        expiresAt,
        impersonatedBy: ctx.userId,
        ...(organizationId ? { activeOrganizationId: organizationId } : {}),
      })
      .where(eq(session.id, sessionId));
    await platformAuditService.record(
      db,
      {
        actorId: ctx.userId,
        action: "impersonation.start",
        targetUserId: userId,
        organizationId,
        sessionId,
        reason,
        details: { mode: input.mode, minutes: input.minutes, expiresAt: expiresAt.toISOString() },
      },
      now,
    );
    await tenantRecord(db, organizationId, ctx.userId, "impersonation.start", userId, {
      reason,
      mode: input.mode,
      minutes: input.minutes,
      expiresAt: expiresAt.toISOString(),
    });
    // Board M15: the tenant's owners hear of it, whoever's account was entered.
    if (organizationId)
      tellByEmail(organizationId, {
        kind: "support_access",
        reason,
        minutes: input.minutes,
        readOnly: input.mode === "read",
        at: now,
      });
    return { sessionId, operatorId: ctx.userId, userId, organizationId, reason, mode: input.mode, expiresAt };
  },

  /** Board Z13: the support access a session is, or null for a person's own session. */
  async current(db: Db, sessionId: string): Promise<Impersonation | null> {
    const [row] = await db
      .select({
        operatorId: platformAuditLog.actorId,
        userId: platformAuditLog.targetUserId,
        organizationId: platformAuditLog.touchedOrganizationId,
        reason: platformAuditLog.reason,
        details: platformAuditLog.details,
        expiresAt: session.expiresAt,
      })
      .from(platformAuditLog)
      .innerJoin(session, eq(session.id, platformAuditLog.sessionId))
      .where(and(eq(platformAuditLog.sessionId, sessionId), eq(platformAuditLog.action, "impersonation.start")))
      .limit(1);
    if (!row?.userId) return null;
    return {
      sessionId,
      operatorId: row.operatorId,
      userId: row.userId,
      organizationId: row.organizationId,
      reason: row.reason ?? "",
      mode: row.details.mode === "full" ? "full" : "read",
      expiresAt: row.expiresAt,
    };
  },

  /** Board Z13 "Termina": records the end; the caller closes the session (Better Auth's stopImpersonating). */
  async end(db: Db, current: Impersonation, now = new Date()) {
    await platformAuditService.record(
      db,
      {
        actorId: current.operatorId,
        action: "impersonation.end",
        targetUserId: current.userId,
        organizationId: current.organizationId,
        sessionId: current.sessionId,
      },
      now,
    );
    await tenantRecord(db, current.organizationId, current.operatorId, "impersonation.end", current.userId, {});
  },
};

/**
 * The tenant sees support access in its own register too (board P17): who entered, whose account, why. The entry
 * is written under the tenant's row-level security, channel "platform", by the operator.
 */
async function tenantRecord(
  db: Db,
  organizationId: string | null,
  operatorId: string,
  action: "impersonation.start" | "impersonation.end",
  targetUserId: string,
  details: Record<string, unknown>,
) {
  if (!organizationId) return;
  // Whose account it was, by name (the email when they gave none), so the customer's register says it.
  const [who] = await db.select({ name: user.name, email: user.email }).from(user).where(eq(user.id, targetUserId));
  const label = who?.name || who?.email || null;
  await withTenant(db, { organizationId }, (tx) =>
    recordAudit(
      tx,
      { organizationId, userId: operatorId, role: "sales", channel: "ui" },
      { action, channel: "platform", subject: { type: "member", id: targetUserId, label }, details },
    ),
  );
}
