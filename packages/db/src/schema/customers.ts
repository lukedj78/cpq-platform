import { sql } from "drizzle-orm";
import { index, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";

/*
 * Customers (F5.3.1, boards G6, G7 and G17): the companies and people an organization quotes. A company has a VAT
 * number, a person a tax code. RLS in migrations/0029_customers.sql; no DELETE grant: a customer quoted stays.
 */
export type CustomerKind = "company" | "person";

export const customers = pgTable(
  "customers",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    organizationId: text("organization_id").notNull(),
    kind: text("kind").$type<CustomerKind>().notNull(),
    /** The company's name, or the person's first and last name. */
    name: text("name").notNull(),
    vatNumber: text("vat_number"),
    taxCode: text("tax_code"),
    email: text("email"),
    phone: text("phone"),
    address: text("address"),
    city: text("city"),
    /** For the delivery zone and transport (G17's hint). */
    postalCode: text("postal_code"),
    /** What the company does, in the organization's words (G6: "Impresa edile"). */
    sector: text("sector"),
    /** Their own price list (G7, G17); null: the list for everyone, or the product's own price. */
    priceListId: text("price_list_id"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("customers_org_id_uq").on(t.organizationId, t.id),
    index("customers_org_name_idx").on(t.organizationId, t.name),
  ],
);
