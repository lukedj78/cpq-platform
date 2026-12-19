import { sql } from "drizzle-orm";
import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/**
 * A workspace groups products inside a tenant (e.g. "Pergole", "Serramenti").
 * Every tenant table carries organization_id; RLS in migrations/0002_workspaces.sql filters on it.
 */
export const workspaces = pgTable(
  "workspaces",
  {
    // Server-generated: a caller-chosen id would turn a unique-key conflict into a probe of other tenants.
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    organizationId: text("organization_id").notNull(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("workspaces_organization_idx").on(t.organizationId)],
);
