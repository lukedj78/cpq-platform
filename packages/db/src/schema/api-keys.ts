import { sql } from "drizzle-orm";
import { index, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

/*
 * API keys (board C5, F6.1, ADR 0019). RLS and the key lookup (api_key_resolve) in migrations/0024_api_keys.sql.
 */

export type ApiKeyEnvironment = "live" | "test";

export const apiKeys = pgTable(
  "api_keys",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    organizationId: text("organization_id").notNull(),
    name: text("name").notNull(),
    /** The key's first characters, to tell keys apart. Never enough to use it. */
    start: text("start").notNull(),
    /** SHA-256 of the key, hex. The key itself is shown once and never stored. */
    keyHash: text("key_hash").notNull(),
    environment: text("environment").$type<ApiKeyEnvironment>().notNull(),
    scopes: text("scopes").array().notNull().default(sql`'{}'`),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedBy: text("revoked_by"),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("api_keys_hash_idx").on(t.keyHash), index("api_keys_org_idx").on(t.organizationId, t.createdAt)],
);
