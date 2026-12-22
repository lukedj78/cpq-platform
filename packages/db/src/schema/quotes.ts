import { sql } from "drizzle-orm";
import { date, foreignKey, integer, jsonb, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";
import { configurations } from "./configurations.ts";
import { customers } from "./customers.ts";
import { modelVersions, products } from "./models.ts";

/*
 * Quotes (Fetta A step 8, wireframes G4 and G5). A quote is a snapshot, immutable for the
 * application role (no UPDATE or DELETE grant, migrations/0008_rls_quotes.sql): it keeps the
 * selections, the engine's evaluation and price breakdown, the price date and the sha256 of the
 * version document. The PDF is rendered from this row alone, so it comes out the same every time,
 * and the engine can recompute it from the version to prove it.
 */
export const quotes = pgTable(
  "quotes",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    organizationId: text("organization_id").notNull(),
    /** Per-organization sequence; the code shown to people is PR-<year>-<number>. */
    number: integer("number").notNull(),
    /** ADR 0022: a revision is a new row with the same number; earlier rows never change. */
    revision: integer("revision").notNull().default(1),
    /** What changed in this revision (G16), null for the first one. */
    revisionNote: text("revision_note"),
    configurationId: text("configuration_id").notNull(),
    productId: text("product_id").notNull(),
    modelVersionId: text("model_version_id").notNull(),
    documentSha256: text("document_sha256").notNull(),
    /** Who issues the quote, as it was at issue time: { name }. */
    issuer: jsonb("issuer").notNull(),
    title: text("title").notNull(),
    selections: jsonb("selections").notNull(),
    evaluation: jsonb("evaluation").notNull(),
    breakdown: jsonb("breakdown").notNull(),
    priceDate: date("price_date").notNull(),
    gross: text("gross").notNull(),
    currency: text("currency").notNull(),
    /** The customer its configuration had when it was issued (G7's quotes). */
    customerId: text("customer_id"),
    /** The organization price list version it was priced with (ADR 0020); null: the product's own price. */
    priceListVersionId: text("price_list_version_id"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("quotes_org_id_uq").on(t.organizationId, t.id),
    unique("quotes_org_number_revision_uq").on(t.organizationId, t.number, t.revision),
    foreignKey({
      columns: [t.organizationId, t.configurationId],
      foreignColumns: [configurations.organizationId, configurations.id],
    }),
    foreignKey({ columns: [t.organizationId, t.productId], foreignColumns: [products.organizationId, products.id] }),
    foreignKey({
      name: "quotes_customer_fk",
      columns: [t.organizationId, t.customerId],
      foreignColumns: [customers.organizationId, customers.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.modelVersionId],
      foreignColumns: [modelVersions.organizationId, modelVersions.id],
    }),
  ],
);

/*
 * What happened to a quote after it was issued (wireframe G5's status): sent to the customer, accepted, declined.
 * The quote stays immutable; its status is its latest event. Append-only for the application role, like the quote.
 */
export const quoteEvents = pgTable(
  "quote_events",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    organizationId: text("organization_id").notNull(),
    quoteId: text("quote_id").notNull(),
    kind: text("kind", { enum: ["sent", "accepted", "declined"] }).notNull(),
    by: text("by").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [foreignKey({ columns: [t.organizationId, t.quoteId], foreignColumns: [quotes.organizationId, quotes.id] })],
);

/*
 * A quote's positions (ADR 0021, wireframe G13): each freezes a configuration as the quote does, with its number in
 * the quote and a quantity. Position 1 is the quote's own snapshot. While the quote has no event (a draft) the
 * application role can add and remove positions (not position 1) and change a quantity; once sent, nothing.
 */
export const quotePositions = pgTable(
  "quote_positions",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    organizationId: text("organization_id").notNull(),
    quoteId: text("quote_id").notNull(),
    number: integer("number").notNull(),
    quantity: integer("quantity").notNull().default(1),
    configurationId: text("configuration_id").notNull(),
    productId: text("product_id").notNull(),
    modelVersionId: text("model_version_id").notNull(),
    documentSha256: text("document_sha256").notNull(),
    title: text("title").notNull(),
    selections: jsonb("selections").notNull(),
    evaluation: jsonb("evaluation").notNull(),
    breakdown: jsonb("breakdown").notNull(),
    priceDate: date("price_date").notNull(),
    gross: text("gross").notNull(),
    currency: text("currency").notNull(),
    priceListVersionId: text("price_list_version_id"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("quote_positions_org_quote_number_uq").on(t.organizationId, t.quoteId, t.number),
    foreignKey({
      name: "quote_positions_quote_fk",
      columns: [t.organizationId, t.quoteId],
      foreignColumns: [quotes.organizationId, quotes.id],
    }),
    foreignKey({
      name: "quote_positions_configuration_fk",
      columns: [t.organizationId, t.configurationId],
      foreignColumns: [configurations.organizationId, configurations.id],
    }),
  ],
);

/*
 * A quote's extra items (wireframe G13, F5.2.5): transport, fitting, a free line the seller writes. An amount in
 * minor units times a quantity, with the VAT of the quote's first position. Added and removed while the quote is a
 * draft; never changed.
 */
export const quoteExtras = pgTable(
  "quote_extras",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    organizationId: text("organization_id").notNull(),
    quoteId: text("quote_id").notNull(),
    number: integer("number").notNull(),
    label: text("label").notNull(),
    detail: text("detail"),
    quantity: integer("quantity").notNull().default(1),
    amount: text("amount").notNull(),
    vatBasisPoints: integer("vat_basis_points").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("quote_extras_org_quote_number_uq").on(t.organizationId, t.quoteId, t.number),
    foreignKey({
      name: "quote_extras_quote_fk",
      columns: [t.organizationId, t.quoteId],
      foreignColumns: [quotes.organizationId, quotes.id],
    }),
  ],
);
