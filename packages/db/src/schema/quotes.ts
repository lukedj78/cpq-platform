import { sql } from "drizzle-orm";
import { date, foreignKey, integer, jsonb, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";
import { configurations } from "./configurations.ts";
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
    /** Per-organization sequence; the code shown to people is PRV-<number>. */
    number: integer("number").notNull(),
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
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("quotes_org_id_uq").on(t.organizationId, t.id),
    unique("quotes_org_number_uq").on(t.organizationId, t.number),
    foreignKey({
      columns: [t.organizationId, t.configurationId],
      foreignColumns: [configurations.organizationId, configurations.id],
    }),
    foreignKey({ columns: [t.organizationId, t.productId], foreignColumns: [products.organizationId, products.id] }),
    foreignKey({
      columns: [t.organizationId, t.modelVersionId],
      foreignColumns: [modelVersions.organizationId, modelVersions.id],
    }),
  ],
);
