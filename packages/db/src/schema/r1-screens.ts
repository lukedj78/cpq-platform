import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, unique } from "drizzle-orm/pg-core";
import { organization, user } from "./auth.ts";
import { products } from "./models.ts";
import { webhookDeliveries } from "./webhooks.ts";

/* The tables of migrations/0040_r1_screens.sql, one screen each. */

const id = () => text("id").primaryKey().default(sql`gen_random_uuid()::text`);
const at = (name: string) => timestamp(name, { withTimezone: true });

/** Board C9: the addresses an organization had before; anyone reads them, the organization writes its own. */
export const organizationSlugs = pgTable(
  "organization_slugs",
  {
    slug: text("slug").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    changedBy: text("changed_by").notNull(),
    changedAt: at("changed_at").notNull().defaultNow(),
  },
  (t) => [index("organization_slugs_org_idx").on(t.organizationId)],
);

/** Boards C20, C30: a pack the organization installed or took away; no row, installed when a product came from it. */
export const organizationPacks = pgTable(
  "organization_packs",
  {
    organizationId: text("organization_id").notNull(),
    packId: text("pack_id").notNull(),
    version: integer("version").notNull(),
    installed: boolean("installed").notNull().default(true),
    updatedBy: text("updated_by").notNull(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.organizationId, t.packId] })],
);

/** Board C21: what a person is told in the app, one row a person. */
export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    organizationId: text("organization_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    dedupeKey: text("dedupe_key"),
    createdAt: at("created_at").notNull().defaultNow(),
    readAt: at("read_at"),
    doneAt: at("done_at"),
  },
  (t) => [
    unique("notifications_dedupe_uq").on(t.organizationId, t.userId, t.dedupeKey),
    index("notifications_person_idx").on(t.organizationId, t.userId, t.createdAt.desc()),
  ],
);

/** Board C22: where each event reaches a person; no row, the platform's default. */
export const notificationPreferences = pgTable(
  "notification_preferences",
  {
    organizationId: text("organization_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    inApp: boolean("in_app").notNull(),
    email: boolean("email").notNull(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.organizationId, t.userId, t.kind] })],
);

/** Board E6: every run of a product's test cases. Append-only. */
export const modelTestRuns = pgTable(
  "model_test_runs",
  {
    id: id(),
    organizationId: text("organization_id").notNull(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    target: text("target", { enum: ["draft", "version"] }).notNull(),
    targetNumber: integer("target_number").notNull(),
    documentSha256: text("document_sha256").notNull(),
    passed: integer("passed").notNull(),
    total: integer("total").notNull(),
    durationMs: integer("duration_ms").notNull(),
    results: jsonb("results").$type<unknown[]>().notNull().default(sql`'[]'::jsonb`),
    reason: text("reason").$type<"manual" | "review" | "publish">().notNull(),
    channel: text("channel").notNull(),
    startedBy: text("started_by").notNull(),
    startedAt: at("started_at").notNull().defaultNow(),
  },
  (t) => [unique("model_test_runs_product_number_uq").on(t.organizationId, t.productId, t.number)],
);

/** Board C28: each attempt of a webhook delivery. Append-only. */
export const webhookDeliveryAttempts = pgTable(
  "webhook_delivery_attempts",
  {
    id: id(),
    organizationId: text("organization_id").notNull(),
    deliveryId: text("delivery_id")
      .notNull()
      .references(() => webhookDeliveries.id, { onDelete: "cascade" }),
    attempt: integer("attempt").notNull(),
    at: at("at").notNull(),
    responseStatus: integer("response_status"),
    responseBody: text("response_body"),
    error: text("error"),
    durationMs: integer("duration_ms").notNull(),
  },
  (t) => [index("webhook_delivery_attempts_delivery_idx").on(t.organizationId, t.deliveryId, t.at)],
);

/** Board P12: the emails the platform sent, never their content. A platform table: no tenant reads it. */
export const emailLog = pgTable(
  "email_log",
  {
    id: id(),
    at: at("at").notNull().defaultNow(),
    template: text("template").notNull(),
    recipient: text("recipient").notNull(),
    redirected: boolean("redirected").notNull().default(false),
    providerId: text("provider_id"),
    status: text("status").notNull(),
    error: text("error"),
    checkedAt: at("checked_at"),
    touchedOrganizationId: text("touched_organization_id"),
  },
  (t) => [index("email_log_at_idx").on(t.at.desc())],
);
