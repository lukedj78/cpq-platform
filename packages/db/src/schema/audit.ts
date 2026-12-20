import { sql } from "drizzle-orm";
import { index, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/*
 * The organization's activity register (migrations/0018_audit_log.sql, boards C7 and C29): every change,
 * who made it and from where. Tenant table under RLS, append-only for the application role.
 */

export type AuditChannel = "ui" | "eve" | "api" | "mcp" | "pack" | "platform";

export const auditLog = pgTable(
  "audit_log",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    organizationId: text("organization_id").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    actorId: text("actor_id").notNull(),
    channel: text("channel").$type<AuditChannel>().notNull(),
    action: text("action").notNull(),
    subjectType: text("subject_type").notNull(),
    subjectId: text("subject_id"),
    subjectLabel: text("subject_label"),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  },
  (t) => [
    index("audit_log_org_at_idx").on(t.organizationId, t.at),
    index("audit_log_actor_idx").on(t.organizationId, t.actorId, t.at),
  ],
);
