import { sql } from "drizzle-orm";
import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/*
 * The organization's brand (white label, board C38; migrations/0025_brand.sql). One row per organization, under
 * RLS. The values are parsed by the brand service; no row means the platform's own look.
 */
export const brandSettings = pgTable("brand_settings", {
  organizationId: text("organization_id").primaryKey(),
  values: jsonb("values").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  updatedBy: text("updated_by").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
