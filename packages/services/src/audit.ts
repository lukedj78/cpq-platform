/**
 * The organization's activity register (roadmap F2.5, boards C7 and C29). Every service that changes
 * something calls `recordAudit` inside its own tenant transaction, so the entry commits or rolls back
 * with the change. Rows are append-only: the database refuses UPDATE and DELETE to the app role.
 */
import { type AuditChannel, type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import { and, desc, eq, gte, lt, or, type SQL } from "drizzle-orm";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";

const { auditLog } = schema;

/** Stable codes the UI translates. Add new ones here, never reuse one for another meaning. */
export type AuditAction =
  | "model.change"
  | "model.read"
  | "proposal.accepted"
  | "proposal.rejected"
  | "model.undo"
  | "model.redo"
  | "model.discarded"
  | "model.imported"
  | "model.review_requested"
  | "model.approved"
  | "model.rejected"
  | "model.published"
  | "model.deprecated"
  | "product.created"
  | "test.saved"
  | "test.deleted"
  | "product.archived"
  | "product.restored"
  | "configurator.created"
  | "configurator.archived"
  | "configurator.restored"
  | "configurator.deleted"
  | "configuration.saved"
  | "quote.created"
  | "quote.status"
  | "quote.position_added"
  | "quote.position_changed"
  | "quote.position_removed"
  | "quote.extra_added"
  | "quote.extra_removed"
  | "quote.revised"
  | "customer.created"
  | "customer.updated"
  | "price_list.created"
  | "data_table.created"
  | "data_table.saved"
  | "price_list.published"
  | "price_list.deleted"
  | "site_request.status"
  | "api_key.created"
  | "api_key.revoked"
  | "webhook.created"
  | "webhook.updated"
  | "webhook.deleted"
  | "member.invited"
  | "member.role"
  | "member.removed"
  | "member.sessions_closed"
  | "agent.authorized"
  | "agent.revoked"
  | "impersonation.start"
  | "impersonation.end"
  | "organization.updated"
  | "organization.transferred"
  | "pack.installed"
  | "pack.updated"
  | "pack.removed"
  | "brand.changed"
  | "ai_key.set"
  | "ai_key.removed"
  | "capability.changed"
  | "tenant.changed";

export type AuditSubjectType =
  | "product"
  | "configurator"
  | "configuration"
  | "quote"
  | "customer"
  | "price_list"
  | "data_table"
  | "site_request"
  | "member"
  | "organization"
  | "pack"
  | "api_key"
  | "agent"
  | "webhook";

export interface AuditInput {
  action: AuditAction;
  subject: { type: AuditSubjectType; id?: string | null; label?: string | null };
  details?: Record<string, unknown>;
  /** Defaults to the context's user and channel. */
  actorId?: string;
  channel?: AuditChannel;
}

export async function recordAudit(tx: Tx, ctx: ServiceContext, e: AuditInput): Promise<void> {
  await tx.insert(auditLog).values({
    organizationId: ctx.organizationId,
    actorId: e.actorId ?? ctx.userId,
    channel: e.channel ?? ctx.channel,
    action: e.action,
    subjectType: e.subject.type,
    subjectId: e.subject.id ?? null,
    subjectLabel: e.subject.label ?? null,
    details:
      ctx.source && (ctx.source.device || ctx.source.ip) ? { ...e.details, source: ctx.source } : (e.details ?? {}),
  });
}

export interface AuditRow {
  id: string;
  at: Date;
  actorId: string;
  channel: AuditChannel;
  action: string;
  subjectType: string;
  subjectId: string | null;
  subjectLabel: string | null;
  details: Record<string, unknown>;
}

export interface AuditFilter {
  actorId?: string;
  channel?: AuditChannel;
  /** Only entries of the last N days (by `now`). */
  days?: number;
  /** Keyset pagination: entries strictly older than this cursor (from `next`). */
  before?: string;
  limit?: number;
  now?: Date;
}

const MAX_LIMIT = 200;

/** Cursor = "<iso time>|<id>": stable order even when two entries share the same instant. */
const encode = (r: Pick<AuditRow, "at" | "id">) => `${r.at.toISOString()}|${r.id}`;
function decode(cursor: string): { at: Date; id: string } {
  const [at, id] = cursor.split("|");
  const d = new Date(at ?? "");
  if (!id || Number.isNaN(d.getTime())) throw new ServiceError("invalid", "bad cursor");
  return { at: d, id };
}

export const auditService = {
  /** Newest first, filtered as in board C7 (person, origin, period). */
  async list(db: Db, ctx: ServiceContext, f: AuditFilter = {}): Promise<{ rows: AuditRow[]; next: string | null }> {
    assertCan(ctx, "audit:read");
    const limit = Math.min(Math.max(f.limit ?? 50, 1), MAX_LIMIT);
    const where: SQL[] = [];
    if (f.actorId) where.push(eq(auditLog.actorId, f.actorId));
    if (f.channel) where.push(eq(auditLog.channel, f.channel));
    if (f.days) where.push(gte(auditLog.at, new Date((f.now ?? new Date()).getTime() - f.days * 86_400_000)));
    if (f.before) {
      const c = decode(f.before);
      where.push(or(lt(auditLog.at, c.at), and(eq(auditLog.at, c.at), lt(auditLog.id, c.id))) as SQL);
    }
    return withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, async (tx) => {
      const rows = (await tx
        .select()
        .from(auditLog)
        .where(where.length ? and(...where) : undefined)
        .orderBy(desc(auditLog.at), desc(auditLog.id))
        .limit(limit + 1)) as AuditRow[];
      const page = rows.slice(0, limit);
      const last = page.at(-1);
      return { rows: page, next: rows.length > limit && last ? encode(last) : null };
    });
  },

  /** One entry, for the detail sheet (board C29). */
  async get(db: Db, ctx: ServiceContext, id: string): Promise<AuditRow> {
    assertCan(ctx, "audit:read");
    return withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, async (tx) => {
      const [row] = (await tx.select().from(auditLog).where(eq(auditLog.id, id))) as AuditRow[];
      if (!row) throw new ServiceError("not_found", "audit entry not found");
      return row;
    });
  },
};
