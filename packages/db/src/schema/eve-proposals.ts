import { boolean, index, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/*
 * What eve draws from a product's documents (roadmap F4.3, F4.5, boards F3, F4; migrations/0044_eve_proposals.sql):
 * the draft changes she proposes, each an engine command with where it comes from, and the questions she asks. The
 * sources' shape is the service's (packages/services/src/eve-proposals.ts). Under RLS.
 */
export const eveQuestions = pgTable(
  "eve_questions",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    productId: text("product_id").notNull(),
    runId: text("run_id"),
    position: integer("position").notNull(),
    /** The interview's topic it belongs to (F4.7). */
    topic: text("topic"),
    question: text("question").notNull(),
    context: text("context"),
    options: jsonb("options").$type<string[]>().notNull().default([]),
    sources: jsonb("sources").$type<unknown[]>().notNull().default([]),
    status: text("status").notNull().default("open"),
    answer: text("answer"),
    answeredBy: text("answered_by"),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("eve_questions_org_product_position").on(t.organizationId, t.productId, t.position)],
);

export const eveProposals = pgTable(
  "eve_proposals",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    productId: text("product_id").notNull(),
    runId: text("run_id"),
    position: integer("position").notNull(),
    /** `change`: an engine command; `test`: a test case (F4.4). */
    kind: text("kind").notNull().default("change"),
    title: text("title").notNull(),
    command: jsonb("command").$type<object>().notNull(),
    sources: jsonb("sources").$type<unknown[]>().notNull(),
    confidence: text("confidence").notNull(),
    conflict: boolean("conflict").notNull().default(false),
    status: text("status").notNull().default("open"),
    edited: boolean("edited").notNull().default(false),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("eve_proposals_org_product_position").on(t.organizationId, t.productId, t.position)],
);
