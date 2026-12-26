/**
 * What eve draws from a product's documents (roadmap F4.3, F4.5, boards F3, F4). She reads the passages, proposes
 * changes to the draft, one engine command each, and asks where a document is unclear or silent. eve proposes, the
 * engine decides, a person accepts (ADR 0002):
 *
 * - a proposal says where it comes from, always: a passage with the very words, or a person's answer. Words that are
 *   not there are refused, so an invented source never reaches a person;
 * - the engine tries each proposal on the draft with the ones before it; what it refuses goes back to eve, unsaved;
 * - a person accepts, changes or refuses each one, and the engine checks again before the change enters the draft.
 */
import { randomUUID } from "node:crypto";
import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import {
  applyCommand,
  checkDraft,
  checkExpression,
  compile,
  type DraftDiagnostic,
  type DraftDocument,
  type ModelCommand,
  ModelCommandSchema,
} from "@cpq-platform/engine";
import { and, asc, eq, inArray, isNotNull, max, sql } from "drizzle-orm";
import { z } from "zod";
import { capabilityService } from "./capabilities.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { noteProposals, workId } from "./eve-runs.ts";
import { commitCommand, doc, draftOf, draftToRead, productAudit } from "./models.ts";
import { cleanText } from "./passages.ts";

const { documents, documentPassages, eveProposals, eveQuestions } = schema;

/** Where a proposal comes from: words in a document's passage, or in a person's answer to one of eve's questions. */
export type EveSource =
  | { type: "passage"; documentId: string; document: string; page: number | null; position: number; quote: string }
  | { type: "answer"; questionId: string; question: string; quote: string };

export type EveConfidence = "high" | "medium" | "low";

export interface EveProposal {
  id: string;
  title: string;
  command: ModelCommand;
  sources: EveSource[];
  confidence: EveConfidence;
  /** The documents disagree on it. */
  conflict: boolean;
  status: "open" | "accepted" | "rejected";
  /** A person changed it before accepting it. */
  edited: boolean;
}

/** What an interview goes through (board F12), the same in every industry: what belongs to one comes from its answers. */
export const interviewTopics = ["structure", "components", "finishes", "rules", "prices", "limits"] as const;
export type InterviewTopic = (typeof interviewTopics)[number];

export interface EveQuestion {
  id: string;
  /** Asked in an interview, on this topic; null when a document left it open. */
  topic: InterviewTopic | null;
  question: string;
  context: string | null;
  options: string[];
  sources: EveSource[];
  status: "open" | "answered" | "dismissed";
  answer: string | null;
}

export interface EveReview {
  proposals: EveProposal[];
  questions: EveQuestion[];
  /** The engine on the draft with every open proposal accepted, in order; the ones it would refuse, by id. */
  ifAllAccepted: { publishable: boolean; refused: string[]; document: DraftDocument };
  /** The passages the proposals quote, whole, by `passageKey`; one whose document is gone is not here. */
  passages: Record<string, string>;
}

/** A quoted passage's key in {@link EveReview.passages}. */
export const passageKey = (s: { documentId: string; position: number }) => `${s.documentId}:${s.position}`;

/** At most this many open proposals wait on a product, so a reading that runs away stops. */
const maxOpen = 500;
const quote = z.string().trim().min(3).max(600);
export const SourceInput = z.union([
  z.object({ documentId: z.string().min(1), position: z.number().int().min(0), quote }),
  z.object({ questionId: z.string().min(1), quote: z.string().trim().min(1).max(600) }),
]);
export type SourceInput = z.infer<typeof SourceInput>;
const ProposalInput = z.object({
  title: z.string().trim().min(1).max(200),
  command: ModelCommandSchema,
  sources: z.array(SourceInput).min(1).max(5),
  confidence: z.enum(["high", "medium", "low"]),
  conflict: z.boolean().default(false),
});
const QuestionInput = z.object({
  topic: z.enum(interviewTopics).optional(),
  question: z.string().trim().min(1).max(500),
  context: z.string().trim().min(1).max(500).optional(),
  options: z.array(z.string().trim().min(1).max(120)).max(4).default([]),
  sources: z.array(SourceInput).max(5).default([]),
});
const Batch = z.object({
  proposals: z.array(z.unknown()).max(50).default([]),
  questions: z.array(z.unknown()).max(20).default([]),
});

export interface Refusal {
  /** Its place in what eve sent. */
  index: number;
  reason: string;
}

/** Words as they compare: no Markdown marks, no case, one space. What a table's pipes or a bold cut is still the same. */
const plain = (s: string) =>
  cleanText(s)
    .replace(/[|*_`#]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

export const issue = (e: z.ZodError) =>
  e.issues
    .slice(0, 3)
    .map((i) => `${i.path.join(".") || "input"}: ${i.message}`)
    .join("; ");

/** Checks each source against what it names; a string says why one is refused. */
export async function sourcesOf(tx: Tx, productId: string, inputs: SourceInput[]): Promise<EveSource[] | string> {
  const out: EveSource[] = [];
  for (const s of inputs) {
    if ("questionId" in s) {
      const [q] = await tx
        .select()
        .from(eveQuestions)
        .where(and(eq(eveQuestions.id, s.questionId), eq(eveQuestions.productId, productId)));
      if (q?.status !== "answered" || !q.answer) return `question ${s.questionId} has no answer`;
      if (!plain(q.answer).includes(plain(s.quote))) return `the answer to ${s.questionId} does not say "${s.quote}"`;
      out.push({ type: "answer", questionId: q.id, question: q.question, quote: s.quote });
      continue;
    }
    const [p] = await tx
      .select({ name: documents.name, page: documentPassages.page, text: documentPassages.text })
      .from(documentPassages)
      .innerJoin(documents, eq(documents.id, documentPassages.documentId))
      .where(
        and(
          eq(documents.id, s.documentId),
          eq(documents.productId, productId),
          eq(documentPassages.position, s.position),
        ),
      );
    if (!p) return `no passage ${s.position} in document ${s.documentId} of this product`;
    const words = plain(s.quote);
    if (words.length < 3 || !plain(p.text).includes(words)) return `passage ${s.position} does not say "${s.quote}"`;
    out.push({
      type: "passage",
      documentId: s.documentId,
      document: p.name,
      page: p.page,
      position: s.position,
      quote: s.quote,
    });
  }
  return out;
}

/**
 * What the engine finds in a draft, its prices too. A draft with no attribute yet stops the engine at that; a
 * stand-in lets it say the rest, or a rule on attributes nobody proposed would pass.
 */
function findingsOf(document: DraftDocument): DraftDiagnostic[] {
  const { model } = document;
  const probe: DraftDocument =
    model.attributes.length > 0
      ? document
      : { ...document, model: { ...model, attributes: [{ id: "no_attribute_yet", type: "boolean" }] } };
  const found = checkDraft(probe).diagnostics;
  if (found.some((d) => d.level === "error")) return found;
  const cm = compile(probe.model);
  for (const list of document.priceLists)
    for (const rule of list.rules)
      for (const [expr, want] of [
        [rule.when, "boolean"],
        [rule.type === "perUnit" ? rule.quantity : undefined, "number"],
      ] as const) {
        const r = expr ? checkExpression(cm, expr, want) : null;
        if (r && !r.ok)
          found.push({
            level: "error",
            code: "price_expression",
            message: `price "${rule.id}": ${r.message}`,
            where: rule.id,
          });
      }
  return found;
}

const key = (d: DraftDiagnostic) => `${d.code}|${d.where ?? ""}|${d.message}`;

/** One change on a draft: refused by the engine, or for the errors it would bring in that were not there before. */
function tryOn(
  before: DraftDocument,
  command: ModelCommand,
): { ok: true; document: DraftDocument } | { ok: false; reason: string; diagnostics: DraftDiagnostic[] } {
  const r = applyCommand(before, command);
  if (!r.ok) return { ok: false, reason: r.message, diagnostics: [] };
  const had = new Set(findingsOf(before).map(key));
  const broken = findingsOf(r.document).filter((d) => d.level === "error" && !had.has(key(d)));
  if (broken.length > 0) return { ok: false, reason: broken.map((d) => d.message).join("; "), diagnostics: broken };
  return { ok: true, document: r.document };
}

type ProposalRow = typeof eveProposals.$inferSelect;
type QuestionRow = typeof eveQuestions.$inferSelect;

const proposal = (r: ProposalRow): EveProposal => ({
  id: r.id,
  title: r.title,
  command: r.command as ModelCommand,
  sources: r.sources as EveSource[],
  confidence: r.confidence as EveConfidence,
  conflict: r.conflict,
  status: r.status as EveProposal["status"],
  edited: r.edited,
});
const question = (r: QuestionRow): EveQuestion => ({
  id: r.id,
  topic: r.topic as InterviewTopic | null,
  question: r.question,
  context: r.context,
  options: r.options,
  sources: r.sources as EveSource[],
  status: r.status as EveQuestion["status"],
  answer: r.answer,
});

/** A product's proposed changes; the test cases eve proposes share the table and have their own service (eve-tests.ts). */
const changes = (productId: string) => and(eq(eveProposals.productId, productId), eq(eveProposals.kind, "change"));

const openOf = (tx: Tx, productId: string) =>
  tx
    .select()
    .from(eveProposals)
    .where(and(changes(productId), eq(eveProposals.status, "open")))
    .orderBy(asc(eveProposals.position));

async function passagesOf(tx: Tx, sources: EveSource[]): Promise<Record<string, string>> {
  const quoted = sources.flatMap((s) => (s.type === "passage" ? [s] : []));
  if (quoted.length === 0) return {};
  const wanted = new Set(quoted.map(passageKey));
  const rows = await tx
    .select({
      documentId: documentPassages.documentId,
      position: documentPassages.position,
      text: documentPassages.text,
    })
    .from(documentPassages)
    .where(
      and(
        inArray(documentPassages.documentId, [...new Set(quoted.map((s) => s.documentId))]),
        inArray(documentPassages.position, [...new Set(quoted.map((s) => s.position))]),
      ),
    );
  return Object.fromEntries(rows.filter((r) => wanted.has(passageKey(r))).map((r) => [passageKey(r), r.text]));
}

/** Every open proposal on the draft, in order; one the engine refuses is left out and named. */
function allOn(start: DraftDocument, open: ProposalRow[]): { document: DraftDocument; refused: string[] } {
  let document = start;
  const refused: string[] = [];
  for (const p of open) {
    const r = tryOn(document, p.command as ModelCommand);
    if (r.ok) document = r.document;
    else refused.push(p.id);
  }
  return { document, refused };
}

/** Board F9's row for each reading touched: how many proposals and accepted changes, questions still open. */
async function noteRuns(
  tx: Tx,
  ctx: ServiceContext,
  runIds: (string | null)[],
  now: Date,
  /** What a run that starts now is; one there already keeps its kind. */
  kinds?: Map<string, "documents" | "interview">,
) {
  for (const runId of new Set(runIds)) {
    if (!runId) continue;
    const ps = await tx.select().from(eveProposals).where(eq(eveProposals.runId, runId));
    const qs = await tx.select().from(eveQuestions).where(eq(eveQuestions.runId, runId));
    const first = ps[0] ?? qs[0];
    if (!first) continue;
    const read = new Map<string, string>();
    for (const s of [...ps, ...qs].flatMap((r) => r.sources as EveSource[]))
      if (s.type === "passage") read.set(s.documentId, s.document);
    const questions = qs.filter((q) => q.status === "open").length;
    await noteProposals(
      tx,
      ctx,
      {
        runId,
        kind: kinds?.get(runId) ?? "documents",
        productId: first.productId,
        subject: [...read.values()].join(", ") || (qs[0]?.question ?? ""),
        open: ps.filter((p) => p.status === "open").length + questions,
        result: {
          proposals: ps.length,
          questions,
          answers: qs.filter((q) => q.status === "answered").length,
          commands: ps.filter((p) => p.status === "accepted").length,
          documents: read.size,
        },
      },
      now,
    );
  }
}

/** Only a person, in the app, decides on what eve proposed. */
export function assertPerson(ctx: ServiceContext) {
  assertCan(ctx, "model:edit");
  if (ctx.channel !== "ui") throw new ServiceError("forbidden", "a person decides on eve's proposals, in the app");
}

/** Puts one proposal in the draft, logged as eve's change and as the person's yes. The draft is locked by the caller. */
async function accept(tx: Tx, ctx: ServiceContext, row: ProposalRow, edit: ModelCommand | null, now: Date) {
  const command = edit ?? (row.command as ModelCommand);
  const tried = tryOn(doc((await draftOf(tx, row.productId)).document), command);
  if (!tried.ok) throw new ServiceError("conflict", tried.reason, { reason: "engine", diagnostics: tried.diagnostics });
  await commitCommand(tx, { ...ctx, channel: "eve" }, row.productId, command);
  await tx
    .update(eveProposals)
    .set({ status: "accepted", command, edited: edit !== null, decidedBy: ctx.userId, decidedAt: now })
    .where(eq(eveProposals.id, row.id));
  await productAudit(tx, ctx, row.productId, "proposal.accepted", {
    proposal: row.title,
    proposalId: row.id,
    command,
    sources: row.sources,
    ...(edit ? { proposed: row.command } : {}),
  });
}

export async function openRow(tx: Tx, id: string, kind: "change" | "test" = "change"): Promise<ProposalRow> {
  const [found] = await tx
    .select({ productId: eveProposals.productId })
    .from(eveProposals)
    .where(and(eq(eveProposals.id, id), eq(eveProposals.kind, kind)));
  if (!found) throw new ServiceError("not_found", "no such proposal");
  // The draft first, then the proposal: the same order everywhere, so two decisions never wait for each other.
  await draftOf(tx, found.productId);
  const [row] = await tx.select().from(eveProposals).where(eq(eveProposals.id, id)).for("update");
  if (!row) throw new ServiceError("not_found", "no such proposal");
  if (row.status !== "open") throw new ServiceError("conflict", "already decided", { reason: "decided" });
  return row;
}

export const eveProposalsService = {
  /**
   * What eve drew from the documents: each proposal and question that holds is saved, each that does not comes back
   * with why, for her to correct. Nothing enters the draft.
   */
  async propose(
    db: Db,
    ctx: ServiceContext,
    productId: string,
    input: unknown,
    session: string | null = null,
    now = new Date(),
  ): Promise<{
    saved: { id: string; title: string }[];
    refused: Refusal[];
    asked: string[];
    refusedQuestions: Refusal[];
  }> {
    assertCan(ctx, "model:edit");
    const batch = Batch.safeParse(input);
    if (!batch.success) throw new ServiceError("invalid", issue(batch.error));
    return withTenant(db, ctx, async (tx) => {
      if (ctx.channel !== "ui") await capabilityService.require(tx, ctx.organizationId, ctx.channel, { scoped: true });
      const draft = await draftOf(tx, productId);
      const open = await openOf(tx, productId);
      if (open.length + batch.data.proposals.length > maxOpen)
        throw new ServiceError("conflict", `at most ${maxOpen} proposals wait on a product: a person decides first`);
      const talk = await tx
        .select({ id: eveQuestions.id, status: eveQuestions.status })
        .from(eveQuestions)
        .where(and(eq(eveQuestions.productId, productId), isNotNull(eveQuestions.topic)));
      const told = new Set(talk.map((q) => q.id));
      let waiting = talk.some((q) => q.status === "open");
      // What comes from an interview alone is its work; the rest is the documents'.
      const runs = new Map<string, "documents" | "interview">();
      const runOf = (interview: boolean) => {
        if (!session) return null;
        const kind = interview ? "interview" : "documents";
        const id = workId(ctx, session, productId, kind);
        runs.set(id, kind);
        return id;
      };
      const base = { organizationId: ctx.organizationId, productId, createdAt: now };
      let working = allOn(doc(draft.document), open).document;

      const saved: { id: string; title: string }[] = [];
      const refused: Refusal[] = [];
      let at = await nextPosition(tx, eveProposals, productId);
      for (const [index, raw] of batch.data.proposals.entries()) {
        const p = ProposalInput.safeParse(raw);
        if (!p.success) {
          refused.push({ index, reason: issue(p.error) });
          continue;
        }
        const sources = await sourcesOf(tx, productId, p.data.sources);
        if (typeof sources === "string") {
          refused.push({ index, reason: sources });
          continue;
        }
        const r = tryOn(working, p.data.command);
        if (!r.ok) {
          refused.push({ index, reason: r.reason });
          continue;
        }
        working = r.document;
        const id = randomUUID();
        const { title, command, confidence, conflict } = p.data;
        const fromInterview = sources.every((s) => s.type === "answer" && told.has(s.questionId));
        await tx.insert(eveProposals).values({
          ...base,
          id,
          runId: runOf(fromInterview),
          position: at++,
          title,
          command,
          sources,
          confidence,
          conflict,
        });
        saved.push({ id, title });
      }

      const asked: string[] = [];
      const refusedQuestions: Refusal[] = [];
      at = await nextPosition(tx, eveQuestions, productId);
      for (const [index, raw] of batch.data.questions.entries()) {
        const q = QuestionInput.safeParse(raw);
        if (q.success && q.data.topic && waiting) {
          refusedQuestions.push({
            index,
            reason: "an interview asks one question at a time: one waits for its answer",
          });
          continue;
        }
        const sources = q.success ? await sourcesOf(tx, productId, q.data.sources) : issue(q.error);
        if (!q.success || typeof sources === "string") {
          refusedQuestions.push({ index, reason: String(sources) });
          continue;
        }
        const id = randomUUID();
        const { topic, question, context, options } = q.data;
        await tx.insert(eveQuestions).values({
          ...base,
          id,
          runId: runOf(topic !== undefined),
          position: at++,
          topic: topic ?? null,
          question,
          context: context ?? null,
          options,
          sources,
        });
        if (topic) waiting = true;
        asked.push(id);
      }
      await noteRuns(tx, ctx, [...runs.keys()], now, runs);
      return { saved, refused, asked, refusedQuestions };
    });
  },

  /** Boards F3 and F4: every proposal and question of a product, and what the engine says if all are accepted. */
  async review(db: Db, ctx: ServiceContext, productId: string): Promise<EveReview> {
    assertCan(ctx, "model:read");
    return withTenant(db, ctx, async (tx) => {
      const draft = await draftToRead(tx, productId);
      const ps = await tx.select().from(eveProposals).where(changes(productId)).orderBy(asc(eveProposals.position));
      const qs = await tx
        .select()
        .from(eveQuestions)
        .where(eq(eveQuestions.productId, productId))
        .orderBy(asc(eveQuestions.position));
      const all = allOn(
        doc(draft.document),
        ps.filter((p) => p.status === "open"),
      );
      return {
        proposals: ps.map(proposal),
        questions: qs.map(question),
        ifAllAccepted: {
          publishable: checkDraft(all.document).publishable,
          refused: all.refused,
          document: all.document,
        },
        passages: await passagesOf(
          tx,
          ps.flatMap((p) => p.sources as EveSource[]),
        ),
      };
    });
  },

  /** A person accepts a proposal, as it is or as they changed it; the engine checks it on the draft of now. */
  async accept(db: Db, ctx: ServiceContext, id: string, edit?: unknown, now = new Date()): Promise<void> {
    assertPerson(ctx);
    const command = edit === undefined ? null : ModelCommandSchema.safeParse(edit);
    if (command && !command.success) throw new ServiceError("invalid", issue(command.error), { field: "command" });
    await withTenant(db, ctx, async (tx) => {
      const row = await openRow(tx, id);
      if (command && command.data.type !== (row.command as ModelCommand).type)
        throw new ServiceError("invalid", "a changed proposal stays the same kind of change", { field: "command" });
      await accept(tx, ctx, row, command?.data ?? null, now);
      await noteRuns(tx, ctx, [row.runId], now);
    });
  },

  async reject(db: Db, ctx: ServiceContext, id: string, now = new Date()): Promise<void> {
    assertPerson(ctx);
    await withTenant(db, ctx, async (tx) => {
      const row = await openRow(tx, id);
      await rejectRows(tx, ctx, [row], now);
    });
  },

  /** «Accetta le N ad alta fiducia»: in order; one the engine refuses stays open and is named. */
  async acceptConfident(
    db: Db,
    ctx: ServiceContext,
    productId: string,
    now = new Date(),
  ): Promise<{ accepted: number; left: { id: string; title: string; reason: string }[] }> {
    assertPerson(ctx);
    return withTenant(db, ctx, async (tx) => {
      await draftOf(tx, productId);
      const rows = (await openOf(tx, productId)).filter((r) => r.confidence === "high" && !r.conflict);
      const left: { id: string; title: string; reason: string }[] = [];
      for (const row of rows) {
        try {
          await accept(tx, ctx, row, null, now);
        } catch (e) {
          // The engine's no comes before anything is written, so the others go on.
          if (!(e instanceof ServiceError) || (e.details as { reason?: string } | undefined)?.reason !== "engine")
            throw e;
          left.push({ id: row.id, title: row.title, reason: e.message });
        }
      }
      await noteRuns(
        tx,
        ctx,
        rows.map((r) => r.runId),
        now,
      );
      return { accepted: rows.length - left.length, left };
    });
  },

  /** «Rifiuta le restanti». */
  async rejectRest(db: Db, ctx: ServiceContext, productId: string, now = new Date()): Promise<{ rejected: number }> {
    assertPerson(ctx);
    return withTenant(db, ctx, async (tx) => {
      await draftOf(tx, productId);
      const rows = await openOf(tx, productId);
      await rejectRows(tx, ctx, rows, now);
      return { rejected: rows.length };
    });
  },

  /** Board F4: a person answers a question in words or with one of its options; eve can then quote the answer. */
  async answer(db: Db, ctx: ServiceContext, id: string, answer: unknown, now = new Date()): Promise<void> {
    assertPerson(ctx);
    const words = typeof answer === "string" ? answer.trim() : "";
    if (!words || words.length > 2000)
      throw new ServiceError("invalid", "answer: 1 to 2000 characters", { field: "answer" });
    await settle(db, ctx, id, { status: "answered", answer: words }, now);
  },

  /** A person leaves a question without an answer: eve cannot quote it, and does not wait for it any more. */
  async dismiss(db: Db, ctx: ServiceContext, id: string, now = new Date()): Promise<void> {
    assertPerson(ctx);
    await settle(db, ctx, id, { status: "dismissed" }, now);
  },

  /** Board F4: what eve asked and nobody answered yet. */
  async openQuestions(db: Db, ctx: ServiceContext, productId: string): Promise<EveQuestion[]> {
    assertCan(ctx, "model:read");
    return withTenant(db, ctx, async (tx) => {
      await draftToRead(tx, productId);
      const rows = await tx
        .select()
        .from(eveQuestions)
        .where(and(eq(eveQuestions.productId, productId), eq(eveQuestions.status, "open")))
        .orderBy(asc(eveQuestions.position));
      return rows.map(question);
    });
  },
};

async function settle(
  db: Db,
  ctx: ServiceContext,
  id: string,
  to: { status: "answered"; answer: string } | { status: "dismissed" },
  now: Date,
) {
  await withTenant(db, ctx, async (tx) => {
    const [row] = await tx
      .update(eveQuestions)
      .set({ ...to, answeredBy: ctx.userId, answeredAt: now })
      .where(and(eq(eveQuestions.id, id), eq(eveQuestions.status, "open")))
      .returning();
    if (!row) throw new ServiceError("not_found", "no such open question");
    await noteRuns(tx, ctx, [row.runId], now);
  });
}

async function rejectRows(tx: Tx, ctx: ServiceContext, rows: ProposalRow[], now: Date) {
  if (rows.length === 0) return;
  await tx
    .update(eveProposals)
    .set({ status: "rejected", decidedBy: ctx.userId, decidedAt: now })
    .where(
      inArray(
        eveProposals.id,
        rows.map((r) => r.id),
      ),
    );
  for (const r of rows)
    await productAudit(tx, ctx, r.productId, "proposal.rejected", {
      proposal: r.title,
      proposalId: r.id,
      command: r.command,
      sources: r.sources,
    });
  await noteRuns(
    tx,
    ctx,
    rows.map((r) => r.runId),
    now,
  );
}

export async function nextPosition(tx: Tx, table: typeof eveProposals | typeof eveQuestions, productId: string) {
  const [r] = await tx
    .select({ last: max(table.position) })
    .from(table)
    .where(sql`${table.productId} = ${productId}`);
  return (r?.last ?? -1) + 1;
}
