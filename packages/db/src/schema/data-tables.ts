import { sql } from "drizzle-orm";
import { jsonb, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";

/*
 * Organization data tables (ADR 0023, boards D18, D19, D29). The organization edits them here; each product draft
 * keeps the engine's copy of the tables it uses, and the version freezes it. RLS in migrations/0036_data_tables.sql.
 */

/** A column: a key (`exact`, or `upTo` on a number) or a value; `text` values never reach the engine. */
export interface DataTableColumn {
  id: string;
  label: string;
  /** `amount`: money in the currency's units, two decimals at most (the quote's extra items read it). */
  type: "text" | "integer" | "decimal" | "amount" | "boolean";
  unit?: string;
  key?: "exact" | "upTo";
}

/** A row: one cell per column, in column order. Numbers and booleans are required, text may be empty (null). */
export type DataTableCell = string | number | boolean | null;

export const dataTables = pgTable(
  "data_tables",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    organizationId: text("organization_id").notNull(),
    /** The name expressions use (`colori_ral`): fixed at creation. */
    name: text("name").notNull(),
    label: text("label").notNull(),
    /** The industry pack it came from (`tende-pergole`); null: the organization's own. */
    sourcePack: text("source_pack"),
    columns: jsonb("columns").$type<DataTableColumn[]>().notNull(),
    rows: jsonb("rows").$type<DataTableCell[][]>().notNull().default([]),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedBy: text("updated_by").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("data_tables_org_id_uq").on(t.organizationId, t.id),
    unique("data_tables_org_name_uq").on(t.organizationId, t.name),
  ],
);
