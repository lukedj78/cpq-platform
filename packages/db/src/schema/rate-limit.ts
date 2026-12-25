import { bigint, integer, pgTable, text } from "drizzle-orm/pg-core";

// Better Auth's sign-in attempts per address and path, kept in the database so every server instance counts the same
// attempts (roadmap F2.2.9). Better Auth reads and writes it as the model `rateLimit`; old rows are pruned by it.
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});
