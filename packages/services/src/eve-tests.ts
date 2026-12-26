/**
 * The test cases eve proposes for a product (roadmap F4.4, board E5): choices and what the engine must answer, drawn
 * from its Rules and Constraints or from its documents. eve proposes, the engine decides, a person accepts (ADR 0002):
 *
 * - each case says where it comes from: an element of the draft, words in a passage, or a person's answer;
 * - the engine runs each on the draft before it is saved. One drawn from the model alone must pass, or it says
 *   something the model does not. One drawn from a document may fail: that is a difference a person should see;
 * - only a case a person accepts joins the product's tests.
 */
import { randomUUID } from "node:crypto";
import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import {
  checkDraft,
  compile,
  type DraftDocument,
  firingExample,
  neverFired,
  runTestCase,
  type Selections,
  type TestCase,
  TestCaseSchema,
  type TestResult,
} from "@cpq-platform/engine";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { capabilityService } from "./capabilities.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import {
  assertPerson,
  type EveSource,
  issue,
  nextPosition,
  openRow,
  type Refusal,
  SourceInput,
  sourcesOf,
} from "./eve-proposals.ts";
import { noteProposals, workId } from "./eve-runs.ts";
import { doc, draftOf, draftToRead, productAudit } from "./models.ts";

const { eveProposals, modelTestCases } = schema;

/** Where a test comes from: as a proposed change, or a Rule or Constraint of the draft it puts to the test. */
export type EveTestSource = EveSource | { type: "element"; kind: "rule" | "constraint"; elementId: string };

export interface EveTestProposal {
  id: string;
  test: TestCase;
  sources: EveTestSource[];
  /** The engine's answer on the draft of now; null while the draft has errors and cannot run. */
  result: TestResult | null;
}

/** At most this many proposed tests wait on a product. */
const maxOpen = 100;
const ElementInput = z.object({ elementId: z.string().min(1) });
const TestInput = z.object({
  test: TestCaseSchema.strict(),
  sources: z
    .array(z.union([SourceInput, ElementInput]))
    .min(1)
    .max(5),
});
const Batch = z.object({ tests: z.array(z.unknown()).min(1).max(30) });

const today = (now: Date) => now.toISOString().slice(0, 10);
const same = (a: TestCase, b: TestCase) => canonical(a) === canonical(b);
/** A test's choices and expectation, whatever the order they were written in. */
const canonical = ({ selections, expectation }: TestCase) =>
  JSON.stringify([
    Object.entries(selections).sort(byKey),
    expectation.status,
    expectation.gross,
    Object.entries(expectation.values ?? {}).sort(byKey),
  ]);
const byKey = ([a]: [string, unknown], [b]: [string, unknown]) => (a < b ? -1 : a > b ? 1 : 0);

/** The draft as the engine can run it; one with errors has no tests to propose. */
function runnable(document: DraftDocument): DraftDocument {
  if (!checkDraft(document).publishable)
    throw new ServiceError("conflict", "the draft has errors: the engine cannot run tests on it", { reason: "draft" });
  return document;
}

/** Why a test cannot be asked of this draft, or null: it must name what is there and expect something. */
function unfit(document: DraftDocument, test: TestCase): string | null {
  const known = new Map(document.model.attributes.map((a) => [a.id, a]));
  const { status, gross, values = {} } = test.expectation;
  if (!status && gross === undefined && Object.keys(values).length === 0)
    return "expectation: say what the engine must answer";
  for (const [id, value] of [...Object.entries(test.selections), ...Object.entries(values)]) {
    const a = known.get(id);
    if (!a) return `no attribute "${id}" in the draft`;
    if (!("options" in a)) continue;
    const gone = (Array.isArray(value) ? value : [value]).find((v) => !a.options.some((o) => o.id === v));
    if (gone !== undefined) return `"${id}" has no option "${String(gone)}"`;
  }
  return null;
}

const answerOf = (r: TestResult) =>
  r.failures.map((f) => `${f.field} is ${JSON.stringify(f.actual)}, not ${JSON.stringify(f.expected)}`).join("; ");

async function testSources(
  tx: Tx,
  productId: string,
  document: DraftDocument,
  inputs: z.infer<typeof TestInput>["sources"],
): Promise<EveTestSource[] | string> {
  const out: EveTestSource[] = [];
  for (const s of inputs) {
    if (!("elementId" in s)) {
      const checked = await sourcesOf(tx, productId, [s]);
      if (typeof checked === "string") return checked;
      out.push(...checked);
      continue;
    }
    const { rules, constraints } = document.model;
    const kind = rules.some((r) => r.id === s.elementId)
      ? "rule"
      : constraints.some((c) => c.id === s.elementId)
        ? "constraint"
        : null;
    if (!kind) return `no Rule or Constraint "${s.elementId}" in the draft`;
    out.push({ type: "element", kind, elementId: s.elementId });
  }
  return out;
}

const casesOf = (tx: Tx, productId: string) =>
  tx.select().from(modelTestCases).where(eq(modelTestCases.productId, productId)).orderBy(asc(modelTestCases.name));

const proposedOf = (tx: Tx, productId: string) =>
  tx
    .select()
    .from(eveProposals)
    .where(and(eq(eveProposals.productId, productId), eq(eveProposals.kind, "test")))
    .orderBy(asc(eveProposals.position));

const caseOf = (r: typeof modelTestCases.$inferSelect) =>
  ({ name: r.name, selections: r.selections, expectation: r.expectation }) as TestCase;

/** Board F9's row for the work these tests belong to: how many, and how many a person took. */
async function noteWork(tx: Tx, ctx: ServiceContext, runId: string | null, now: Date) {
  if (!runId) return;
  const rows = await tx
    .select()
    .from(eveProposals)
    .where(eq(eveProposals.runId, runId))
    .orderBy(asc(eveProposals.position));
  const [first] = rows;
  if (!first) return;
  await noteProposals(
    tx,
    ctx,
    {
      runId,
      kind: "tests",
      productId: first.productId,
      subject: first.title,
      open: rows.filter((r) => r.status === "open").length,
      result: { proposals: rows.length, tests: rows.filter((r) => r.status === "accepted").length },
    },
    now,
  );
}

export const eveTestsService = {
  /**
   * What eve starts from: the product's tests and how they do on the draft, and the Rules none of them sets off, each
   * with choices the engine found that do.
   */
  async read(db: Db, ctx: ServiceContext, productId: string, now = new Date()) {
    assertCan(ctx, "model:read");
    return withTenant(db, ctx, async (tx) => {
      const document = runnable(doc((await draftToRead(tx, productId)).document));
      const cases = (await casesOf(tx, productId)).map(caseOf);
      const proposed = await proposedOf(tx, productId);
      const tried = [
        ...cases,
        ...proposed.filter((p) => p.status === "open").map((p) => p.command as unknown as TestCase),
      ].map((c) => c.selections as Selections);
      const cm = compile(document.model);
      return {
        tests: cases.map((c) => ({ ...c, passed: runTestCase(document, c, today(now)).passed })),
        proposed: proposed.map((p) => ({ name: p.title, status: p.status })),
        untestedRules: neverFired(cm, tried).map((id) => ({ id, firesWith: firingExample(cm, id) ?? null })),
      };
    });
  },

  /** Each test that holds is saved for a person; each that does not comes back with why. The draft does not change. */
  async propose(
    db: Db,
    ctx: ServiceContext,
    productId: string,
    input: unknown,
    session: string | null = null,
    now = new Date(),
  ): Promise<{ saved: { id: string; name: string; passed: boolean; answer: string }[]; refused: Refusal[] }> {
    assertCan(ctx, "model:edit");
    const batch = Batch.safeParse(input);
    if (!batch.success) throw new ServiceError("invalid", issue(batch.error));
    return withTenant(db, ctx, async (tx) => {
      if (ctx.channel !== "ui") await capabilityService.require(tx, ctx.organizationId, ctx.channel, { scoped: true });
      const document = runnable(doc((await draftOf(tx, productId)).document));
      const proposed = await proposedOf(tx, productId);
      if (proposed.filter((p) => p.status === "open").length + batch.data.tests.length > maxOpen)
        throw new ServiceError(
          "conflict",
          `at most ${maxOpen} proposed tests wait on a product: a person decides first`,
        );
      // What is there already, and what a person said no to.
      const known = [
        ...(await casesOf(tx, productId)).map(caseOf),
        ...proposed.map((p) => p.command as unknown as TestCase),
      ];
      const runId = session ? workId(ctx, session, productId, "tests") : null;
      const saved: { id: string; name: string; passed: boolean; answer: string }[] = [];
      const refused: Refusal[] = [];
      let position = await nextPosition(tx, eveProposals, productId);
      for (const [index, raw] of batch.data.tests.entries()) {
        const t = TestInput.safeParse(raw);
        if (!t.success) {
          refused.push({ index, reason: issue(t.error) });
          continue;
        }
        const { test } = t.data;
        const sources = await testSources(tx, productId, document, t.data.sources);
        const wrong =
          typeof sources === "string"
            ? sources
            : known.some((k) => same(k, test))
              ? "the product has this test already, or a person refused it"
              : unfit(document, test);
        if (wrong !== null || typeof sources === "string") {
          refused.push({ index, reason: String(wrong) });
          continue;
        }
        const result = runTestCase(document, test, today(now));
        if (!result.passed && sources.every((s) => s.type === "element")) {
          refused.push({ index, reason: `the model does not say so: ${answerOf(result)}` });
          continue;
        }
        const id = randomUUID();
        await tx.insert(eveProposals).values({
          id,
          organizationId: ctx.organizationId,
          productId,
          runId,
          position: position++,
          kind: "test",
          title: test.name,
          command: test,
          sources,
          confidence: result.passed ? "high" : "low",
          conflict: !result.passed,
          createdAt: now,
        });
        known.push(test);
        saved.push({ id, name: test.name, passed: result.passed, answer: answerOf(result) });
      }
      await noteWork(tx, ctx, runId, now);
      return { saved, refused };
    });
  },

  /** Board E5: the tests waiting for a person, each with the engine's answer on the draft of now. */
  async waiting(db: Db, ctx: ServiceContext, productId: string, now = new Date()): Promise<EveTestProposal[]> {
    assertCan(ctx, "model:read");
    return withTenant(db, ctx, async (tx) => {
      const document = doc((await draftToRead(tx, productId)).document);
      const runs = checkDraft(document).publishable;
      return (await proposedOf(tx, productId))
        .filter((p) => p.status === "open")
        .map((p) => {
          const test = p.command as unknown as TestCase;
          return {
            id: p.id,
            test,
            sources: p.sources as EveTestSource[],
            result: runs ? runTestCase(document, test, today(now)) : null,
          };
        });
    });
  },

  /** A person takes a test, as it is or as they changed it: it joins the product's tests. */
  async accept(db: Db, ctx: ServiceContext, id: string, edit?: unknown, now = new Date()): Promise<void> {
    assertPerson(ctx);
    const changed = edit === undefined ? null : TestCaseSchema.safeParse(edit);
    if (changed && !changed.success) throw new ServiceError("invalid", issue(changed.error));
    await withTenant(db, ctx, async (tx) => {
      const row = await openRow(tx, id, "test");
      const test = changed?.data ?? (row.command as unknown as TestCase);
      const wrong = unfit(doc((await draftOf(tx, row.productId)).document), test);
      if (wrong) throw new ServiceError("conflict", wrong, { reason: "engine" });
      await tx.insert(modelTestCases).values({
        organizationId: ctx.organizationId,
        productId: row.productId,
        name: test.name,
        selections: test.selections,
        expectation: test.expectation,
        updatedBy: ctx.userId,
      });
      await tx
        .update(eveProposals)
        .set({
          status: "accepted",
          title: test.name,
          command: test,
          edited: changed !== null,
          decidedBy: ctx.userId,
          decidedAt: now,
        })
        .where(eq(eveProposals.id, id));
      await productAudit(tx, ctx, row.productId, "proposal.accepted", {
        proposal: test.name,
        proposalId: id,
        test,
        sources: row.sources,
        ...(changed ? { proposed: row.command } : {}),
      });
      await noteWork(tx, ctx, row.runId, now);
    });
  },

  async reject(db: Db, ctx: ServiceContext, id: string, now = new Date()): Promise<void> {
    assertPerson(ctx);
    await withTenant(db, ctx, async (tx) => {
      const row = await openRow(tx, id, "test");
      await tx
        .update(eveProposals)
        .set({ status: "rejected", decidedBy: ctx.userId, decidedAt: now })
        .where(eq(eveProposals.id, id));
      await productAudit(tx, ctx, row.productId, "proposal.rejected", {
        proposal: row.title,
        proposalId: id,
        test: row.command,
        sources: row.sources,
      });
      await noteWork(tx, ctx, row.runId, now);
    });
  },
};
