import { sql } from "drizzle-orm";
import { foreignKey, index, integer, jsonb, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";
import { customers } from "./customers.ts";
import { modelVersions, products } from "./models.ts";

/*
 * Saved configurations (Fetta A step 6, wireframe G1). A configuration belongs to the published
 * version it was made on, so it always reopens with the same rules and prices. `status` and
 * `gross` are what the engine computed on the server when it was saved (ADR 0012): the list
 * shows them without running the engine again. RLS in migrations/0006_rls_configurations.sql.
 */
export const configurations = pgTable(
  "configurations",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    organizationId: text("organization_id").notNull(),
    /** Per-organization sequence; the code shown to people is CFG-<number>. */
    number: integer("number").notNull(),
    name: text("name").notNull(),
    /** Who made it (wireframe G1's origin): `team` in the app, `widget` from the configurator on the customer's site. */
    source: text("source", { enum: ["team", "widget"] })
      .notNull()
      .default("team"),
    productId: text("product_id").notNull(),
    modelVersionId: text("model_version_id").notNull(),
    selections: jsonb("selections").notNull(),
    status: text("status").notNull(),
    /** Gross in minor units, as a decimal string (bigint); null when the price could not be computed. */
    gross: text("gross"),
    currency: text("currency"),
    /** Who it is for (G7): the engine picks the price list meant for this customer. Null: nobody in particular. */
    customerId: text("customer_id"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedBy: text("updated_by").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("configurations_org_id_uq").on(t.organizationId, t.id),
    unique("configurations_org_number_uq").on(t.organizationId, t.number),
    index("configurations_org_updated_idx").on(t.organizationId, t.updatedAt),
    foreignKey({ columns: [t.organizationId, t.productId], foreignColumns: [products.organizationId, products.id] }),
    foreignKey({
      columns: [t.organizationId, t.modelVersionId],
      foreignColumns: [modelVersions.organizationId, modelVersions.id],
    }),
    foreignKey({
      name: "configurations_customer_fk",
      columns: [t.organizationId, t.customerId],
      foreignColumns: [customers.organizationId, customers.id],
    }),
  ],
);
