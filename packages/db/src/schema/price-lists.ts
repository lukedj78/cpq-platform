import { sql } from "drizzle-orm";
import { date, foreignKey, integer, jsonb, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";

/*
 * Organization price lists (ADR 0020, boards D30, D31). `priceLists` is what is being edited; every save publishes
 * an immutable row of `priceListVersions` holding the engine's document (OrgPriceList). RLS in
 * migrations/0030_price_lists.sql; versions are insert and read only for the app role.
 */
export const priceLists = pgTable(
  "price_lists",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    organizationId: text("organization_id").notNull(),
    name: text("name").notNull(),
    /** "Parte da" (D31): the list whose percentage this one adds to. */
    baseListId: text("base_list_id"),
    basisPoints: integer("basis_points").notNull().default(0),
    currency: text("currency").notNull().default("EUR"),
    rateNumerator: integer("rate_numerator"),
    rateDenominator: integer("rate_denominator"),
    rounding: text("rounding").$type<"halfUp" | "halfEven">().notNull().default("halfUp"),
    vatBasisPoints: integer("vat_basis_points").notNull().default(2200),
    audience: text("audience").$type<"everyone" | "assigned">().notNull().default("everyone"),
    validFrom: date("valid_from"),
    validTo: date("valid_to"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("price_lists_org_id_uq").on(t.organizationId, t.id),
    unique("price_lists_org_name_uq").on(t.organizationId, t.name),
  ],
);

export const priceListVersions = pgTable(
  "price_list_versions",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    organizationId: text("organization_id").notNull(),
    priceListId: text("price_list_id").notNull(),
    version: integer("version").notNull(),
    /** The engine's OrgPriceList, with "parte da" already resolved. */
    document: jsonb("document").notNull(),
    publishedBy: text("published_by").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("price_list_versions_org_id_uq").on(t.organizationId, t.id),
    unique("price_list_versions_number_uq").on(t.organizationId, t.priceListId, t.version),
    foreignKey({
      columns: [t.organizationId, t.priceListId],
      foreignColumns: [priceLists.organizationId, priceLists.id],
    }),
  ],
);
