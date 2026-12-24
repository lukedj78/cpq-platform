import { bigint, index, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/*
 * eve's work for each organization (board F9, roadmap F4.1.6) and its cost (F4.1.5; migrations/0041_eve_runs.sql).
 * One row per piece of work, under RLS. `result` holds what came of it as counts (proposals, questions, commands,
 * answers, tests); `cost_micros` is in millionths of `currency`, as the provider bills it.
 */
export const eveRuns = pgTable(
  "eve_runs",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    userId: text("user_id").notNull(),
    kind: text("kind").notNull(),
    productId: text("product_id"),
    status: text("status").notNull(),
    subject: text("subject").notNull(),
    result: jsonb("result").$type<Record<string, number>>().notNull().default({}),
    model: text("model"),
    inputTokens: bigint("input_tokens", { mode: "number" }).notNull().default(0),
    outputTokens: bigint("output_tokens", { mode: "number" }).notNull().default(0),
    costMicros: bigint("cost_micros", { mode: "number" }).notNull().default(0),
    currency: text("currency").notNull().default("USD"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("eve_runs_org_updated").on(t.organizationId, t.updatedAt.desc())],
);
