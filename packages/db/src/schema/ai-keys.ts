import { pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

/*
 * Each organization's own key to an AI provider (BYOK, board C14; migrations/0039_ai_keys.sql). One row per
 * organization and provider, under RLS. `ciphertext` is the key encrypted by the services (secret-box.ts); the
 * plain key is never stored, and `last4` is all the page shows.
 */
export const aiKeys = pgTable(
  "ai_keys",
  {
    organizationId: text("organization_id").notNull(),
    provider: text("provider").notNull(),
    ciphertext: text("ciphertext").notNull(),
    last4: text("last4").notNull(),
    updatedBy: text("updated_by").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.organizationId, t.provider] })],
);
