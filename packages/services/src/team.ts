/**
 * The organization's people beyond what Better Auth's organization plugin does: when each one was last seen (board
 * C2's "Ultimo accesso"), one person's page (C25) and handing the organization to a new owner (C27).
 */
import { type Db, schema, withTenant } from "@cpq-platform/db";
import { and, asc, count, eq, gt, inArray, isNull, max, ne } from "drizzle-orm";
import { type AuditRow, auditService, recordAudit } from "./audit.ts";
import { assertCan, type Role, type ServiceContext, ServiceError } from "./context.ts";

const { invitation, member, organization, passkey, session, user } = schema;

/** One person of the organization, for their page (board C25). */
export interface TeamMember {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: Role;
  since: Date;
  passkeys: number;
  lastActive: Date | null;
  /** The latest things they did here. */
  activity: AuditRow[];
  /** Whether who is asking may change their role, sign them out or remove them: not oneself, an owner only by an owner. */
  editable: boolean;
}

/** Only owners and admins read or change a colleague's page: the same people who invite and remove. */
function assertManages(ctx: ServiceContext) {
  if (ctx.role !== "owner" && ctx.role !== "admin") throw new ServiceError("forbidden", "only owners and admins");
}

/** A member of this organization by the membership's id; one of another organization is not found. */
async function person(db: Pick<Db, "select">, ctx: ServiceContext, id: string) {
  const [row] = await db
    .select({
      id: member.id,
      userId: member.userId,
      role: member.role,
      since: member.createdAt,
      name: user.name,
      email: user.email,
    })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(and(eq(member.id, id), eq(member.organizationId, ctx.organizationId)));
  if (!row) throw new ServiceError("not_found", "member not found");
  return { ...row, role: row.role as Role, name: row.name || row.email };
}

const mayChange = (ctx: ServiceContext, m: { userId: string; role: Role }) =>
  !ctx.readOnly && m.userId !== ctx.userId && (m.role !== "owner" || ctx.role === "owner");

/** What an invitation's page says to who opens its link (board B4). */
export interface OpenInvitation {
  email: string;
  role: string;
  organization: string;
  /** Who invites: their name, or their address when they never gave one. */
  inviter: string;
}

export const teamService = {
  /** The invitation a link leads to, or null when it was used, withdrawn or is too old. The id is the link's secret. */
  async openInvitation(db: Db, id: string): Promise<OpenInvitation | null> {
    const [row] = await db
      .select({
        email: invitation.email,
        role: invitation.role,
        organization: organization.name,
        name: user.name,
        address: user.email,
      })
      .from(invitation)
      .innerJoin(organization, eq(organization.id, invitation.organizationId))
      .innerJoin(user, eq(user.id, invitation.inviterId))
      .where(and(eq(invitation.id, id), eq(invitation.status, "pending"), gt(invitation.expiresAt, new Date())));
    if (!row) return null;
    return { email: row.email, role: row.role ?? "", organization: row.organization, inviter: row.name || row.address };
  },

  /** The last time each of these people used the app: their latest session's last refresh. */
  async lastActive(db: Db, _ctx: ServiceContext, userIds: string[]): Promise<Map<string, Date>> {
    if (userIds.length === 0) return new Map();
    const rows = await db
      .select({ userId: session.userId, at: max(session.updatedAt) })
      .from(session)
      .where(and(inArray(session.userId, userIds), isNull(session.impersonatedBy)))
      .groupBy(session.userId);
    return new Map(rows.flatMap((r) => (r.at ? [[r.userId, r.at] as const] : [])));
  },

  async get(db: Db, ctx: ServiceContext, id: string): Promise<TeamMember> {
    assertManages(ctx);
    assertCan(ctx, "audit:read");
    const m = await person(db, ctx, id);
    const [[keys], seen, { rows }] = await Promise.all([
      db.select({ n: count() }).from(passkey).where(eq(passkey.userId, m.userId)),
      teamService.lastActive(db, ctx, [m.userId]),
      auditService.list(db, ctx, { actorId: m.userId, limit: 3 }),
    ]);
    return {
      ...m,
      passkeys: keys?.n ?? 0,
      lastActive: seen.get(m.userId) ?? null,
      activity: rows,
      editable: mayChange(ctx, m),
    };
  },

  /** C25's "Chiudi tutte le sessioni", for a lost computer or phone: the person signs in again everywhere. */
  async closeSessions(db: Db, ctx: ServiceContext, id: string): Promise<void> {
    assertManages(ctx);
    const m = await person(db, ctx, id);
    if (!mayChange(ctx, m)) throw new ServiceError("forbidden", "not this person's sessions");
    await withTenant(db, ctx, async (tx) => {
      // An operator's support access is not the person's: it ends from the console.
      await tx.delete(session).where(and(eq(session.userId, m.userId), isNull(session.impersonatedBy)));
      await recordAudit(tx, ctx, {
        action: "member.sessions_closed",
        subject: { type: "member", id: m.userId, label: m.name },
        details: { name: m.name },
      });
    });
  },

  /** Who the organization can be handed to: everybody else in it. */
  async successors(db: Db, ctx: ServiceContext): Promise<{ id: string; name: string; email: string }[]> {
    if (ctx.role !== "owner") throw new ServiceError("forbidden", "only an owner");
    const rows = await db
      .select({ id: member.id, name: user.name, email: user.email })
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(and(eq(member.organizationId, ctx.organizationId), ne(member.userId, ctx.userId)))
      .orderBy(asc(user.name), asc(member.id));
    return rows.map((r) => ({ ...r, name: r.name || r.email }));
  },

  /**
   * Board C27: another member becomes owner and who hands over stays as admin, or leaves. Both or neither, so the
   * organization is never without an owner. `confirm` is its name, typed.
   */
  async transfer(
    db: Db,
    ctx: ServiceContext,
    input: { memberId: string; stay: boolean; confirm: string },
  ): Promise<void> {
    if (ctx.role !== "owner" || ctx.readOnly) throw new ServiceError("forbidden", "only an owner");
    await withTenant(db, ctx, async (tx) => {
      // One hand-over at a time: a second one waits, then finds who asked is no longer an owner.
      const [org] = await tx
        .select({ name: organization.name })
        .from(organization)
        .where(eq(organization.id, ctx.organizationId))
        .for("update");
      if (input.confirm.trim().toLowerCase() !== org?.name.trim().toLowerCase())
        throw new ServiceError("invalid", "the name does not match", { field: "confirm" });
      const [me] = await tx
        .select({ id: member.id, role: member.role })
        .from(member)
        .where(and(eq(member.organizationId, ctx.organizationId), eq(member.userId, ctx.userId)));
      if (me?.role !== "owner") throw new ServiceError("forbidden", "only an owner");
      const next = await person(tx, ctx, input.memberId);
      if (next.userId === ctx.userId) throw new ServiceError("invalid", "already the owner", { field: "member" });
      await tx.update(member).set({ role: "owner" }).where(eq(member.id, next.id));
      if (input.stay) await tx.update(member).set({ role: "admin" }).where(eq(member.id, me.id));
      else {
        await tx.delete(member).where(eq(member.id, me.id));
        const [other] = await tx
          .select({ organizationId: member.organizationId })
          .from(member)
          .where(eq(member.userId, ctx.userId))
          .orderBy(asc(member.createdAt))
          .limit(1);
        await tx
          .update(session)
          .set({ activeOrganizationId: other?.organizationId ?? null })
          .where(and(eq(session.userId, ctx.userId), eq(session.activeOrganizationId, ctx.organizationId)));
      }
      await recordAudit(tx, ctx, {
        action: "organization.transferred",
        subject: { type: "member", id: next.userId, label: next.name },
        details: { name: next.name, stayed: input.stay },
      });
    });
  },
};
