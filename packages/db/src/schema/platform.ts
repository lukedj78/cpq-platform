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
  | "pack.access"
  | "settings.update"
  | "capability.update"
  | "tenant.create"
  | "tenant.update"
  | "operator.invite"
  | "pack.publish"
  | "pack.withdraw";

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

/* The platform's settings (migrations/0019_platform_settings.sql, boards P21-P26): one row a section. */
export const platformSettings = pgTable("platform_settings", {
  section: text("section").primaryKey(),
  values: jsonb("values").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  updatedBy: text("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
