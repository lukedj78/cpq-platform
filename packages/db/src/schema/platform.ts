import { sql } from "drizzle-orm";
import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/*
 * The platform's register (migrations/0015_platform_audit.sql): what operators did from the
 * console, who to, why. Append-only; no tenant RLS: the rows are not a tenant's, touched_organization_id only
 * names the tenant an entry touches.
 */

export type PlatformAuditAction =
  | "impersonation.start"
  | "impersonation.end"
  | "user.ban"
  | "user.unban"
  | "user.role"
  | "session.revoke"
  | "pack.access";

export const platformAuditLog = pgTable("platform_audit_log", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  actorId: text("actor_id").notNull(),
  action: text("action").$type<PlatformAuditAction>().notNull(),
  targetUserId: text("target_user_id"),
  touchedOrganizationId: text("touched_organization_id"),
  sessionId: text("session_id"),
  reason: text("reason"),
  details: jsonb("details").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
});
