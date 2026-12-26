/**
 * eve's work for an organization (board F9 «Attività di eve», roadmap F4.1.6) and what it cost (F4.1.5). Each piece of
 * work is one row: a conversation that changes a draft, documents read, an interview, tests generated. It says what
 * eve did and what waits for a person; it decides nothing (ADR 0002: eve proposes, the engine decides, a person
 * accepts). Whoever may change models sees it; eve records it through the app, on the person's behalf.
 */
import { createHash, randomUUID } from "node:crypto";
import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import { desc, eq, gte, isNotNull, ne, or } from "drizzle-orm";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { tellByEmail } from "./notice-events.ts";
import { notify, settleNotifications } from "./notifications.ts";

const { eveRuns, products } = schema;

export const eveRunKinds = ["conversation", "documents", "interview", "tests"] as const;
export type EveRunKind = (typeof eveRunKinds)[number];
/** awaiting: something waits for a person's decision (a change to approve, a question to answer). */
export const eveRunStatuses = ["running", "paused", "awaiting", "done", "failed"] as const;
export type EveRunStatus = (typeof eveRunStatuses)[number];

/** The work whose proposals wait on a product: documents read, an interview, tests. */
export type ProposalWork = Extract<EveRunKind, "documents" | "interview" | "tests">;

/** What came of a piece of work, as counts: proposals, questions, commands, answers, tests, documents. */
export type EveRunResult = Partial<
  Record<"proposals" | "questions" | "commands" | "answers" | "tests" | "documents", number>
>;
const resultKeys = ["proposals", "questions", "commands", "answers", "tests", "documents"] as const;

export interface EveRun {
  id: string;
  kind: EveRunKind;
  status: EveRunStatus;
  subject: string;
  result: EveRunResult;
  product: { id: string; key: string; name: string } | null;
  updatedAt: Date;
}

export interface EveUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
  /** Millionths of `currency`, as the provider bills it. */
  costMicros: number;
  currency: string;
}

export interface EveSummary {
  /** Pieces of work waiting for a person. */
  awaiting: number;
  /** Questions eve asked that wait for an answer: a reading can be finished and leave its questions open. */
  openQuestions: number;
  documentsThisMonth: number;
  /** This month's cost, one entry a currency. */
  costThisMonth: { currency: string; micros: number }[];
}

const count = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 0;

function cleanResult(v: unknown): EveRunResult {
  if (v === undefined) return {};
  if (typeof v !== "object" || v === null)
    throw new ServiceError("invalid", "result: counts only", { field: "result" });
  const out: EveRunResult = {};
  for (const [k, n] of Object.entries(v)) {
    if (!(resultKeys as readonly string[]).includes(k) || !count(n))
      throw new ServiceError("invalid", `result: ${k} is not a count`, { field: "result" });
    out[k as keyof EveRunResult] = n as number;
  }
  return out;
}

function subjectOf(v: unknown) {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s || s.length > 200) throw new ServiceError("invalid", "subject: 1 to 200 characters", { field: "subject" });
  return s;
}

function statusOf(v: unknown): EveRunStatus {
  if (!eveRunStatuses.includes(v as EveRunStatus))
    throw new ServiceError("invalid", "no such status", { field: "status" });
  return v as EveRunStatus;
}

/** Board C21: whoever gave the work hears when it waits for them and when it is done. A conversation ends before their eyes. */
async function tellOf(tx: Tx, run: typeof eveRuns.$inferSelect, now: Date) {
  await settleNotifications(tx, "proposal_pending", "runId", run.id);
  const waits = run.status === "awaiting";
  if (!waits && (run.status !== "done" || run.kind === "conversation")) return;
  const [product] = run.productId
    ? await tx.select({ key: products.key }).from(products).where(eq(products.id, run.productId))
    : [];
  const about = {
    runId: run.id,
    subject: run.subject,
    ...(run.productId && product ? { productId: run.productId, product: product.key } : {}),
  };
  const to = { userId: run.userId };
  if (waits)
    await notify(tx, run.organizationId, {
      kind: "proposal_pending",
      details: about,
      once: `${run.id}:${now.toISOString()}`,
      to,
    });
  else
    await notify(tx, run.organizationId, {
      kind: "eve_done",
      details: { ...about, work: run.kind as EveRunKind, proposals: (run.result as EveRunResult).proposals ?? 0 },
      once: run.id,
      to,
    });
  if (!waits) tellByEmail(run.organizationId, { kind: "eve_done", runId: run.id });
}

/** One row per name, the same every time: a session's work on a product, a session's cost. */
function rowId(name: string) {
  const h = createHash("sha256").update(name).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

/**
 * What eve proposed from a product's documents (F4.3), one row per eve session and product, as it stands now: it waits
 * for the person while a proposal or a question is open. Inside the caller's transaction (eve-proposals.ts).
 */
export async function noteProposals(
  tx: Tx,
  ctx: ServiceContext,
  input: {
    runId: string;
    kind: ProposalWork;
    productId: string;
    subject: string;
    open: number;
    result: EveRunResult;
  },
  now: Date,
): Promise<void> {
  const status: EveRunStatus = input.open > 0 ? "awaiting" : "done";
  const [row] = await tx.select().from(eveRuns).where(eq(eveRuns.id, input.runId)).for("update");
  const [run] = row
    ? await tx
        .update(eveRuns)
        .set({ status, result: input.result, updatedAt: now })
        .where(eq(eveRuns.id, input.runId))
        .returning()
    : await tx
        .insert(eveRuns)
        .values({
          id: input.runId,
          organizationId: ctx.organizationId,
          userId: ctx.userId,
          kind: input.kind,
          productId: input.productId,
          status,
          subject: input.subject.slice(0, 200) || "—",
          result: input.result,
          createdAt: now,
          updatedAt: now,
        })
        .returning();
  if (run && run.status !== row?.status) await tellOf(tx, run, now);
}

/** The row of a session's work of one kind on a product. */
export const workId = (ctx: ServiceContext, session: string, productId: string, kind: ProposalWork) =>
  rowId(`${ctx.organizationId}:${session}:${productId}:${kind}`);

export const startOfMonth = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

export const eveRunsService = {
  /** A piece of work starts: what it is, on which product, in a few words («togli RAL 9005»). */
  async start(
    db: Db,
    ctx: ServiceContext,
    input: { kind: unknown; productId?: unknown; subject: unknown },
    now = new Date(),
  ): Promise<{ id: string }> {
    assertCan(ctx, "model:edit");
    if (!eveRunKinds.includes(input.kind as EveRunKind))
      throw new ServiceError("invalid", "no such kind", { field: "kind" });
    const subject = subjectOf(input.subject);
    const id = randomUUID();
    await withTenant(db, ctx, async (tx) => {
      let productId: string | null = null;
      if (input.productId !== undefined && input.productId !== null) {
        const [p] = await tx
          .select({ id: products.id })
          .from(products)
          .where(eq(products.id, String(input.productId)));
        if (!p) throw new ServiceError("not_found", "no such product");
        productId = p.id;
      }
      await tx.insert(eveRuns).values({
        id,
        organizationId: ctx.organizationId,
        userId: ctx.userId,
        kind: input.kind as EveRunKind,
        productId,
        status: "running",
        subject,
        createdAt: now,
        updatedAt: now,
      });
    });
    return { id };
  },

  /** Where a piece of work stands now, and what came of it so far (the counts replace the old ones). */
  async update(
    db: Db,
    ctx: ServiceContext,
    id: string,
    input: { status?: unknown; result?: unknown },
    now = new Date(),
  ): Promise<void> {
    assertCan(ctx, "model:edit");
    const status = input.status === undefined ? undefined : statusOf(input.status);
    const result = input.result === undefined ? undefined : cleanResult(input.result);
    await withTenant(db, ctx, async (tx) => {
      const [before] = await tx
        .select({ status: eveRuns.status })
        .from(eveRuns)
        .where(eq(eveRuns.id, id))
        .for("update");
      const [run] = await tx
        .update(eveRuns)
        .set({ ...(status ? { status } : {}), ...(result ? { result } : {}), updatedAt: now })
        .where(eq(eveRuns.id, id))
        .returning();
      if (!before || !run) throw new ServiceError("not_found", "no such piece of work");
      if (run.status !== before.status) await tellOf(tx, run, now);
    });
  },

  /** A model call made for a piece of work: its tokens and cost add up on the row. */
  async addUsage(db: Db, ctx: ServiceContext, id: string, usage: EveUsage): Promise<void> {
    assertCan(ctx, "model:edit");
    for (const n of [usage.inputTokens, usage.outputTokens, usage.costMicros])
      if (!count(n)) throw new ServiceError("invalid", "usage: counts only", { field: "usage" });
    if (!/^[A-Z]{3}$/.test(usage.currency))
      throw new ServiceError("invalid", "no such currency", { field: "currency" });
    await withTenant(db, ctx, async (tx) => {
      const [row] = await tx.select().from(eveRuns).where(eq(eveRuns.id, id));
      if (!row) throw new ServiceError("not_found", "no such piece of work");
      if (row.costMicros > 0 && row.currency !== usage.currency)
        throw new ServiceError("invalid", "one currency a piece of work", { field: "currency" });
      await tx
        .update(eveRuns)
        .set({
          model: usage.model,
          inputTokens: row.inputTokens + usage.inputTokens,
          outputTokens: row.outputTokens + usage.outputTokens,
          costMicros: row.costMicros + usage.costMicros,
          currency: usage.currency,
        })
        .where(eq(eveRuns.id, id));
    });
  },

  /**
   * A model call of an eve session (F4.1.5): its tokens and cost, in US dollars as the provider reports them, add up on
   * the session's own row. That row is the session's cost, not a piece of work: the list leaves it out, the month's
   * cost counts it. `model:edit` like the rest: eve reaches models only for whoever may change them.
   */
  async noteUsage(
    db: Db,
    ctx: ServiceContext,
    input: { session: string; inputTokens: unknown; outputTokens: unknown; costUsd: unknown },
    now = new Date(),
  ): Promise<void> {
    assertCan(ctx, "model:edit");
    const cost = typeof input.costUsd === "number" && Number.isFinite(input.costUsd) ? input.costUsd : Number.NaN;
    if (!count(input.inputTokens) || !count(input.outputTokens) || !(cost >= 0))
      throw new ServiceError("invalid", "usage: counts only", { field: "usage" });
    const id = rowId(`${ctx.organizationId}:${input.session}`);
    const tokensIn = input.inputTokens as number;
    const tokensOut = input.outputTokens as number;
    const micros = Math.round(cost * 1_000_000);
    await withTenant(db, ctx, async (tx) => {
      const [row] = await tx.select().from(eveRuns).where(eq(eveRuns.id, id));
      if (row) {
        await tx
          .update(eveRuns)
          .set({
            inputTokens: row.inputTokens + tokensIn,
            outputTokens: row.outputTokens + tokensOut,
            costMicros: row.costMicros + micros,
            updatedAt: now,
          })
          .where(eq(eveRuns.id, id));
        return;
      }
      await tx.insert(eveRuns).values({
        id,
        organizationId: ctx.organizationId,
        userId: ctx.userId,
        kind: "conversation",
        productId: null,
        status: "done",
        subject: "—",
        inputTokens: tokensIn,
        outputTokens: tokensOut,
        costMicros: micros,
        currency: "USD",
        createdAt: now,
        updatedAt: now,
      });
    });
  },

  /**
   * A conversation that changes a product (F4.12), one row per eve session and product: a change the engine accepted
   * waits for the person (`proposed`), a change the person approved is in the draft (`applied`). `summary` is eve's
   * sentence on the change, the row's subject.
   */
  async noteConversation(
    db: Db,
    ctx: ServiceContext,
    input: { session: string; productId: string; summary?: unknown; event: "proposed" | "applied" },
    now = new Date(),
  ): Promise<{ id: string }> {
    assertCan(ctx, "model:edit");
    const id = rowId(`${ctx.organizationId}:${input.session}:${input.productId}`);
    const summary =
      typeof input.summary === "string" && input.summary.trim() ? input.summary.trim().slice(0, 200) : null;
    await withTenant(db, ctx, async (tx) => {
      const [row] = await tx.select().from(eveRuns).where(eq(eveRuns.id, id));
      const before = (row?.result ?? {}) as EveRunResult;
      const result: EveRunResult =
        input.event === "proposed"
          ? { ...before, proposals: (before.proposals ?? 0) + 1 }
          : { ...before, commands: (before.commands ?? 0) + 1 };
      const status: EveRunStatus = input.event === "proposed" ? "awaiting" : "done";
      if (row) {
        const [run] = await tx
          .update(eveRuns)
          .set({ status, result, updatedAt: now, ...(summary ? { subject: summary } : {}) })
          .where(eq(eveRuns.id, id))
          .returning();
        // The person may leave the conversation: what waits for them stays in their notifications until it is settled.
        if (run && run.status !== row.status) await tellOf(tx, run, now);
        return;
      }
      const [p] = await tx.select({ id: products.id }).from(products).where(eq(products.id, input.productId));
      if (!p) throw new ServiceError("not_found", "no such product");
      const [run] = await tx
        .insert(eveRuns)
        .values({
          id,
          organizationId: ctx.organizationId,
          userId: ctx.userId,
          kind: "conversation",
          productId: p.id,
          status,
          subject: summary ?? "—",
          result,
          createdAt: now,
          updatedAt: now,
        })
        .returning();
      if (run) await tellOf(tx, run, now);
    });
    return { id };
  },

  /** Board F9's list: the newest work first. */
  async list(db: Db, ctx: ServiceContext, limit = 50): Promise<EveRun[]> {
    assertCan(ctx, "model:edit");
    return withTenant(db, ctx, async (tx) => {
      const rows = await tx
        .select({ run: eveRuns, pid: products.id, pkey: products.key, pname: products.name })
        .from(eveRuns)
        .leftJoin(products, eq(products.id, eveRuns.productId))
        // A session's cost row (noteUsage) is not a piece of work.
        .where(or(ne(eveRuns.kind, "conversation"), isNotNull(eveRuns.productId)))
        .orderBy(desc(eveRuns.updatedAt))
        .limit(Math.min(Math.max(1, limit), 200));
      return rows.map(({ run, pid, pkey, pname }) => ({
        id: run.id,
        kind: run.kind as EveRunKind,
        status: run.status as EveRunStatus,
        subject: run.subject,
        result: run.result as EveRunResult,
        product: pid && pkey && pname ? { id: pid, key: pkey, name: pname } : null,
        updatedAt: run.updatedAt,
      }));
    });
  },

  /** Board F9's figures: what waits for a person, documents read and cost this month. */
  async summary(db: Db, ctx: ServiceContext, now = new Date()): Promise<EveSummary> {
    assertCan(ctx, "model:edit");
    return withTenant(db, ctx, async (tx) => {
      const month = await tx
        .select()
        .from(eveRuns)
        .where(gte(eveRuns.createdAt, startOfMonth(now)));
      const open = await tx.select({ status: eveRuns.status, result: eveRuns.result }).from(eveRuns);
      const costs = new Map<string, number>();
      for (const r of month) if (r.costMicros > 0) costs.set(r.currency, (costs.get(r.currency) ?? 0) + r.costMicros);
      const standing = open.filter((r) => r.status !== "failed");
      return {
        awaiting: open.filter((r) => r.status === "awaiting").length,
        openQuestions: standing.reduce((n, r) => n + ((r.result as EveRunResult).questions ?? 0), 0),
        documentsThisMonth: month.reduce((n, r) => n + ((r.result as EveRunResult).documents ?? 0), 0),
        costThisMonth: [...costs].map(([currency, micros]) => ({ currency, micros })),
      };
    });
  },
};
