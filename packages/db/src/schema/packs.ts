import { sql } from "drizzle-orm";
import { boolean, integer, jsonb, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";

/*
 * Industry packs loaded as data (ADR 0017, migrations/0014_industry_packs.sql). Platform tables:
 * no organization_id. A trigger keeps published versions immutable and a check constraint keeps
 * a version whose validation failed from ever being published.
 */

export const industryPacks = pgTable("industry_packs", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  sector: text("sector").notNull(),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type IndustryPackStatus = "draft" | "published" | "withdrawn";

export const industryPackVersions = pgTable(
  "industry_pack_versions",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    packId: text("pack_id")
      .notNull()
      .references(() => industryPacks.id),
    version: integer("version").notNull(),
    /** The uploaded files, name -> text, exactly as received. */
    files: jsonb("files").$type<Record<string, string>>().notNull(),
    filesSha256: text("files_sha256").notNull(),
    /** validatePack's PackReport. */
    report: jsonb("report").notNull(),
    /** ValidatedProduct[]: the draft each product gives a tenant. Empty unless the report is ok. */
    products: jsonb("products").notNull().default(sql`'[]'::jsonb`),
    engineVersion: text("engine_version").notNull(),
    validatedAt: timestamp("validated_at", { withTimezone: true }).notNull().defaultNow(),
    durationMs: integer("duration_ms"),
    status: text("status").$type<IndustryPackStatus>().notNull().default("draft"),
    uploadedBy: text("uploaded_by").notNull(),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
    publishedBy: text("published_by"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    warningsConfirmed: boolean("warnings_confirmed").notNull().default(false),
    withdrawnBy: text("withdrawn_by"),
    withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
    withdrawReason: text("withdraw_reason"),
  },
  (t) => [unique("industry_pack_versions_pack_version_uq").on(t.packId, t.version)],
);
