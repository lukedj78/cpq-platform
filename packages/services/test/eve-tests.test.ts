import { E } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { auditService } from "../src/audit.ts";
import { documentsService as docs, documentPrefix } from "../src/documents.ts";
import { eveProposalsService } from "../src/eve-proposals.ts";
import { eveRunsService } from "../src/eve-runs.ts";
import { eveTestsService as eve } from "../src/eve-tests.ts";
import { modelService as m } from "../src/models.ts";
import { passagesOf } from "../src/passages.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, ctx, modeler, organizations, owner, sales, setup } from "./harness.ts";

/** A product where rain means a motor, and a page that says so. */
async function scene() {
  const db = await setup();
  await organizations(db, "org-a", "org-b");
  const { product } = await publishedDoor(db);
  for (const command of [
    { type: "attribute.add", attribute: { id: "sensore", type: "boolean" } },
    { type: "attribute.add", attribute: { id: "motore", type: "boolean" } },
    {
      type: "rule.add",
      rule: {
        id: "r_14",
        when: E.eq("sensore", true),
        actions: [{ do: "require", attr: "motore", values: [true] }],
        reason: "La pioggia chiude da sola",
      },
    },
  ])
    await m.applyCommand(db, modeler, product.id, command);
  const { id: documentId } = await docs.record(db, modeler, {
    name: "listino.pdf",
    contentType: "application/pdf",
    sizeBytes: 1000,
    pathname: `${documentPrefix("org-a")}x1/listino.pdf`,
    productId: product.id,
  });
  await docs.setConversion(db, modeler, documentId, {
    status: "ready",
    markdownPathname: `${documentPrefix("org-a")}x1/listino.pdf.md`,
    pages: 1,
    passages: passagesOf("Il sensore pioggia si monta anche senza motore."),
  });
  const ruled = {
    test: {
      name: "Sensore senza motore",
      selections: { sensore: true, motore: false },
      expectation: { status: "invalid" },
    },
    sources: [{ elementId: "r_14" }],
  };
  return { db, product, documentId, ruled };
}

describe("the tests eve proposes (F4.4)", () => {
  it("tells eve which Rules no test sets off, with choices that do", async () => {
    const { db, product, ruled } = await scene();
    const before = await eve.read(db, modeler, product.id);
    const untested = before.untestedRules.find((r) => r.id === "r_14");
    expect(untested?.firesWith).toMatchObject({ sensore: true });
    await eve.propose(db, modeler, product.id, { tests: [ruled] });
    expect((await eve.read(db, modeler, product.id)).proposed).toEqual([
      { name: "Sensore senza motore", status: "open" },
    ]);
  });

  it("runs each on the draft: one from the model must pass, one from a document may show a difference", async () => {
    const { db, product, documentId, ruled } = await scene();
    const free = { ...ruled.test, name: "Il listino lo permette", expectation: { values: { motore: true } } };
    const r = await eve.propose(db, modeler, product.id, {
      tests: [
        ruled,
        { ...ruled, test: free },
        { test: free, sources: [{ documentId, position: 0, quote: "anche senza motore" }] },
      ],
    });
    expect(r.refused.map((x) => x.index)).toEqual([1]);
    expect(r.refused[0]?.reason).toContain("the model does not say so");
    expect(r.saved.map((s) => s.passed)).toEqual([true, false]);
    const waiting = await eve.waiting(db, sales, product.id);
    expect(waiting.map((w) => [w.test.name, w.result?.passed, w.sources[0]?.type])).toEqual([
      ["Sensore senza motore", true, "element"],
      ["Il listino lo permette", false, "passage"],
    ]);
    // A proposed test is not a proposed change: board F3 does not show it.
    expect((await eveProposalsService.review(db, modeler, product.id)).proposals).toEqual([]);
    expect((await m.listTestCases(db, modeler, product.id)).map((c) => c.name)).not.toContain("Il listino lo permette");
  });

  it("refuses what is not in the draft, expects nothing, has no source or is there already", async () => {
    const { db, product, documentId, ruled } = await scene();
    const { test } = ruled;
    const r = await eve.propose(db, modeler, product.id, {
      tests: [
        { ...ruled, sources: [] },
        { ...ruled, sources: [{ elementId: "r_99" }] },
        { ...ruled, sources: [{ documentId, position: 0, quote: "il motore è di serie" }] },
        { ...ruled, test: { ...test, selections: { tenda: true } } },
        { ...ruled, test: { ...test, expectation: {} } },
        ruled,
        { ...ruled, test: { ...test, name: "Di nuovo", selections: { motore: false, sensore: true } } },
      ],
    });
    expect(r.refused.map((x) => x.index)).toEqual([0, 1, 2, 3, 4, 6]);
    expect(r.saved).toHaveLength(1);
  });

  it("adds a test to the product only when a person takes it, and closes the piece of work", async () => {
    const { db, product, ruled } = await scene();
    const had = (await m.listTestCases(db, modeler, product.id)).length;
    const second = {
      ...ruled,
      test: {
        ...ruled.test,
        name: "Con motore",
        selections: { sensore: true, motore: true },
        expectation: { values: { motore: true } },
      },
    };
    const { saved } = await eve.propose(db, modeler, product.id, { tests: [ruled, second] }, "s1");
    const [a, b] = saved.map((s) => s.id) as [string, string];
    const run = async () => (await eveRunsService.list(db, modeler)).find((x) => x.kind === "tests");
    expect(await run()).toMatchObject({ status: "awaiting", result: { proposals: 2, tests: 0 } });
    expect(await code(eve.accept(db, sales, a))).toBe("forbidden");
    expect(await code(eve.accept(db, { ...modeler, channel: "eve" }, a))).toBe("forbidden");
    expect(await code(eve.accept(db, ctx("u-b", "owner", "org-b"), a))).toBe("not_found");
    expect(await code(eveProposalsService.accept(db, modeler, a))).toBe("not_found");
    await eve.accept(db, modeler, a, { ...ruled.test, name: "R-14 senza motore" });
    await eve.reject(db, modeler, b);
    const cases = await m.listTestCases(db, modeler, product.id);
    expect([cases.length - had, cases.some((c) => c.name === "R-14 senza motore")]).toEqual([1, true]);
    expect(await run()).toMatchObject({ status: "done", result: { proposals: 2, tests: 1 } });
    expect(await eve.waiting(db, modeler, product.id)).toEqual([]);
    const { rows } = await auditService.list(db, owner, {});
    expect(rows.find((e) => e.action === "proposal.accepted")?.details).toMatchObject({
      sources: [{ type: "element", kind: "rule", elementId: "r_14" }],
      proposed: { name: "Sensore senza motore" },
    });
    // What a person refused does not come back.
    expect((await eve.propose(db, modeler, product.id, { tests: [second] })).refused).toHaveLength(1);
  });
});
