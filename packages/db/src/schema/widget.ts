import { sql } from "drizzle-orm";
import { boolean, foreignKey, index, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { configurations } from "./configurations.ts";

/*
 * The configurator widget on the customer's site (F6.8, boards H1-H3, G8, C8). RLS in migrations/0017_widget.sql.
 */

/** Settings > Widget (C8): one row per organization. No row, or `enabled` false: the widget does not load (H8). */
export const widgetSettings = pgTable("widget_settings", {
  organizationId: text("organization_id").primaryKey(),
  enabled: boolean("enabled").notNull().default(false),
  /** The indicative price shown to the end customer while they configure. */
  showPrice: boolean("show_price").notNull().default(false),
  /** Products the widget offers. */
  productIds: text("product_ids").array().notNull().default(sql`'{}'`),
  /** Sites allowed to embed the widget (frame-ancestors). */
  allowedDomains: text("allowed_domains").array().notNull().default(sql`'{}'`),
  updatedBy: text("updated_by").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** A quote request sent from the widget (H2), shown in Website requests (G8). */
export const siteRequests = pgTable(
  "site_requests",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    organizationId: text("organization_id").notNull(),
    configurationId: text("configuration_id").notNull(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    postcode: text("postcode"),
    message: text("message"),
    /** When the end customer accepted the privacy notice. */
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
    /** The language the end customer used, for the reply. */
    locale: text("locale").notNull(),
    status: text("status", { enum: ["new", "handled", "archived"] })
      .notNull()
      .default("new"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedBy: text("updated_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("site_requests_org_status_idx").on(t.organizationId, t.status, t.createdAt),
    foreignKey({
      columns: [t.organizationId, t.configurationId],
      foreignColumns: [configurations.organizationId, configurations.id],
    }),
  ],
);
