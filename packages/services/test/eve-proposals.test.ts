import { E } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { auditService } from "../src/audit.ts";
import { documentsService as docs, documentPrefix } from "../src/documents.ts";
import { eveProposalsService as eve } from "../src/eve-proposals.ts";
import { eveRunsService } from "../src/eve-runs.ts";
import { modelService as m } from "../src/models.ts";
import { passagesOf } from "../src/passages.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, ctx, line, modeler, organizations, owner, sales, setup } from "./harness.ts";

const markdown = `<!-- page 12 -->
# Misure
Profondità massima 4.000 mm. Il montante è **di serie**.

<!-- page 14 -->
| Colore | RAL |
| --- | --- |
| Bianco | 9010 |
| Grigio | 7016 |
`;

async function scene() {
  const db = await setup();
  await organizations(db, "org-a", "org-b");
  const { product } = await publishedDoor(db);
  const { id: documentId } = await docs.record(db, modeler, {
    name: "listino_2027.pdf",
    contentType: "application/pdf",
    sizeBytes: 1000,
    pathname: `${documentPrefix("org-a")}x1/listino_2027.pdf`,
    productId: product.id,
  });
  await docs.setConversion(db, modeler, documentId, {
    status: "ready",
    markdownPathname: `${documentPrefix("org-a")}x1/listino_2027.pdf.md`,
    pages: 14,
    passages: passagesOf(markdown),
  });
  const depth = {
    title: "Profondità",
    command: { type: "attribute.add", attribute: { id: "profondita", type: "integer", min: 500, max: 4000 } },
    sources: [{ documentId, position: 0, quote: "Profondità massima 4.000 mm" }],
    confidence: "high",
  };
  const limit = {
    title: "C-02 profondità max",
    command: {
      type: "constraint.add",
      constraint: {
        id: "c_02",
        severity: "hard",
        expr: E.cmp("<=", E.ref("profondita"), E.lit(3500)),
        message: "Fino a 3,5 m",
      },
    },
    sources: [{ documentId, position: 0, quote: "massima 4.000" }],
    confidence: "low",
    conflict: true,
  };
  const colour = {
    title: "Colore",
    command: { type: "attribute.add", attribute: { id: "colore", type: "enum", options: [{ id: "bianco" }] } },
    sources: [{ documentId, position: 1, quote: "Bianco 9010" }],
    confidence: "high",
  };
  return { db, product, documentId, depth, limit, colour };
}

describe("what eve draws from documents (F4.3)", () => {
  it("saves proposals with the page and words they come from, and leaves the draft as it was", async () => {
    const { db, product, documentId, depth, limit, colour } = await scene();
    const before = await m.getDraft(db, modeler, product.id);
    const r = await eve.propose(db, modeler, product.id, { proposals: [depth, limit, colour] });
    expect(r.refused).toEqual([]);
    const review = await eve.review(db, sales, product.id);
    expect(review.proposals.map((p) => [p.title, p.status, p.confidence, p.conflict])).toEqual([
      ["Profondità", "open", "high", false],
      ["C-02 profondità max", "open", "low", true],
      ["Colore", "open", "high", false],
    ]);
    expect(review.proposals[2]?.sources).toEqual([
      { type: "passage", documentId, document: "listino_2027.pdf", page: 14, position: 1, quote: "Bianco 9010" },
    ]);
    expect(review.ifAllAccepted).toMatchObject({ publishable: true, refused: [] });
    expect(review.passages[`${documentId}:1`]).toContain("Grigio | 7016");
    expect((await m.getDraft(db, modeler, product.id)).document).toEqual(before.document);
  });

  it("refuses a proposal with no source, with words the passage does not say, or that the engine refuses", async () => {
    const { db, product, documentId, depth, limit } = await scene();
    const r = await eve.propose(db, modeler, product.id, {
      proposals: [
        { ...depth, sources: [] },
        { ...depth, sources: [{ documentId, position: 0, quote: "Profondità massima 5.000 mm" }] },
        { ...depth, sources: [{ documentId, position: 9, quote: "Profondità" }] },
        { ...depth, sources: [{ documentId, position: 0, quote: "***" }] },
        // The attribute it reads was never proposed: the engine says so.
        limit,
        { ...depth, command: { type: "attribute.add", attribute: { id: "larghezza", type: "string" } } },
        { ...depth, command: { type: "model.publish" } },
      ],
    });
    expect(r.saved).toEqual([]);
    expect(r.refused.map((x) => x.index)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(r.refused[1]?.reason).toContain("does not say");
    expect((await eve.review(db, modeler, product.id)).proposals).toEqual([]);
  });

  it("refuses what reads attributes nobody proposed, in an empty draft and in a price", async () => {
    const { db, product, documentId, limit } = await scene();
    const empty = await m.createProduct(db, modeler, { configuratorId: await line(db), key: "nuova", name: "Nuova" });
    const { id } = await docs.record(db, modeler, {
      name: "scheda.pdf",
      contentType: "application/pdf",
      sizeBytes: 1000,
      pathname: `${documentPrefix("org-a")}x2/scheda.pdf`,
      productId: empty.id,
    });
    await docs.setConversion(db, modeler, id, {
      status: "ready",
      markdownPathname: `${documentPrefix("org-a")}x2/scheda.pdf.md`,
      pages: 14,
      passages: passagesOf(markdown),
    });
    const there = { ...limit, sources: [{ documentId: id, position: 0, quote: "massima 4.000" }] };
    expect((await eve.propose(db, modeler, empty.id, { proposals: [there] })).refused).toHaveLength(1);
    const price = (attribute: string) => ({
      title: "Bianco",
      command: {
        type: "priceRule.add",
        priceList: "listino",
        rule: { type: "fixed", id: "bianco", label: "Bianco", amount: "100", when: E.eq(attribute, "acciaio") },
      },
      sources: [{ documentId, position: 1, quote: "Bianco" }],
      confidence: "medium",
    });
    const r = await eve.propose(db, modeler, product.id, { proposals: [price("colore"), price("manto")] });
    expect([r.refused.map((x) => x.index), r.saved.length]).toEqual([[0], 1]);
  });

  it("asks where the documents are silent, and lets a proposal quote the person's answer", async () => {
    const { db, product, depth } = await scene();
    const { asked } = await eve.propose(db, modeler, product.id, {
      questions: [{ question: "Il montante si può togliere?", options: ["Sì", "No, mai"] }],
    });
    const from = (quote: string) => ({ ...depth, sources: [{ questionId: asked[0], quote }] });
    expect((await eve.propose(db, modeler, product.id, { proposals: [from("mai")] })).refused).toHaveLength(1);
    await eve.answer(db, modeler, String(asked[0]), "No, mai");
    expect(await code(eve.answer(db, modeler, String(asked[0]), "Sì"))).toBe("not_found");
    const r = await eve.propose(db, modeler, product.id, { proposals: [from("Sì"), from("mai")] });
    expect([r.refused.map((x) => x.index), r.saved.length]).toEqual([[0], 1]);
  });

  it("keeps each organization's proposals its own", async () => {
    const { db, product, depth } = await scene();
    const r = await eve.propose(db, modeler, product.id, { proposals: [depth] });
    const other = ctx("u-b", "owner", "org-b");
    expect(await code(eve.review(db, other, product.id))).toBe("not_found");
    expect(await code(eve.accept(db, other, String(r.saved[0]?.id)))).toBe("not_found");
    expect(await code(eve.propose(db, sales, product.id, { proposals: [depth] }))).toBe("forbidden");
  });
});

describe("a person decides on each proposal (F4.5)", () => {
  it("puts an accepted one in the draft as eve's change, with the yes and the source in the audit", async () => {
    const { db, product, depth } = await scene();
    const { saved } = await eve.propose(db, modeler, product.id, { proposals: [depth] });
    const id = String(saved[0]?.id);
    expect(await code(eve.accept(db, sales, id))).toBe("forbidden");
    expect(await code(eve.accept(db, { ...modeler, channel: "eve" }, id))).toBe("forbidden");
    await eve.accept(db, modeler, id);
    const draft = await m.getDraft(db, modeler, product.id);
    expect(draft.document.model.attributes.map((a) => a.id)).toContain("profondita");
    expect(draft.eveCount).toBe(1);
    expect(await code(eve.reject(db, modeler, id))).toBe("conflict");
    const { rows } = await auditService.list(db, owner, {});
    const yes = rows.find((e) => e.action === "proposal.accepted");
    expect([yes?.channel, yes?.details.proposal]).toEqual(["ui", "Profondità"]);
    expect(yes?.details.sources).toMatchObject([{ page: 12, quote: "Profondità massima 4.000 mm" }]);
  });

  it("takes a person's change to it, and keeps what eve had proposed in the audit", async () => {
    const { db, product, depth } = await scene();
    const { saved } = await eve.propose(db, modeler, product.id, { proposals: [depth] });
    const id = String(saved[0]?.id);
    const edit = { type: "attribute.add", attribute: { id: "profondita", type: "integer", min: 500, max: 3500 } };
    expect(await code(eve.accept(db, modeler, id, { type: "product.rename", label: "x" }))).toBe("invalid");
    await eve.accept(db, modeler, id, edit);
    expect((await eve.review(db, modeler, product.id)).proposals[0]).toMatchObject({ edited: true, command: edit });
    const { rows } = await auditService.list(db, owner, {});
    expect(rows.find((e) => e.action === "proposal.accepted")?.details.proposed).toEqual(depth.command);
  });

  it("does not accept what would break the draft, and says why", async () => {
    const { db, product, depth, limit } = await scene();
    const { saved } = await eve.propose(db, modeler, product.id, { proposals: [depth, limit] });
    const before = await m.getDraft(db, modeler, product.id);
    // The constraint reads an attribute that is still only proposed.
    expect(await code(eve.accept(db, modeler, String(saved[1]?.id)))).toBe("conflict");
    expect((await m.getDraft(db, modeler, product.id)).document).toEqual(before.document);
    await eve.accept(db, modeler, String(saved[0]?.id));
    await eve.accept(db, modeler, String(saved[1]?.id));
    expect((await m.getDraft(db, modeler, product.id)).publishable).toBe(true);
  });

  it("accepts the confident ones together, refuses the rest, and closes the piece of work", async () => {
    const { db, product, depth, limit, colour } = await scene();
    const q = { question: "Il montante si può togliere?" };
    const r = await eve.propose(db, modeler, product.id, { proposals: [depth, limit, colour], questions: [q] }, "s1");
    const run = async () => (await eveRunsService.list(db, modeler)).find((x) => x.kind === "documents");
    expect(await run()).toMatchObject({
      status: "awaiting",
      subject: "listino_2027.pdf",
      result: { proposals: 3, questions: 1, answers: 0, commands: 0, documents: 1 },
    });
    expect(await eve.acceptConfident(db, modeler, product.id)).toEqual({ accepted: 2, left: [] });
    expect(await eve.rejectRest(db, modeler, product.id)).toEqual({ rejected: 1 });
    expect((await run())?.status).toBe("awaiting");
    await eve.answer(db, modeler, String(r.asked[0]), "No");
    expect(await run()).toMatchObject({ status: "done", result: { proposals: 3, questions: 0, commands: 2 } });
  });

  it("leaves open a confident one the draft no longer takes", async () => {
    const { db, product, depth, colour } = await scene();
    await eve.propose(db, modeler, product.id, { proposals: [depth, colour] });
    await m.applyCommand(db, modeler, product.id, depth.command);
    const r = await eve.acceptConfident(db, modeler, product.id);
    expect([r.accepted, r.left.map((x) => x.title)]).toEqual([1, ["Profondità"]]);
  });
});

describe("an interview (F4.7)", () => {
  it("asks one question at a time, and keeps what the person said as the source", async () => {
    const { db, product, depth } = await scene();
    const ask = (question: string) =>
      eve.propose(db, modeler, product.id, { questions: [{ topic: "structure", question }] }, "s1");
    const { asked } = await ask("Quanto può essere profonda?");
    expect((await ask("E quanto larga?")).refusedQuestions).toHaveLength(1);
    expect((await eve.openQuestions(db, sales, product.id)).map((q) => q.topic)).toEqual(["structure"]);
    await eve.answer(db, modeler, String(asked[0]), "Al massimo quattro metri, mai di più.");
    const told = { ...depth, sources: [{ questionId: asked[0], quote: "quattro metri" }] };
    expect((await eve.propose(db, modeler, product.id, { proposals: [told] }, "s1")).saved).toHaveLength(1);
    const runs = (await eveRunsService.list(db, modeler)).filter((r) => r.kind !== "conversation");
    expect(runs).toMatchObject([
      {
        kind: "interview",
        subject: "Quanto può essere profonda?",
        status: "awaiting",
        result: { proposals: 1, answers: 1 },
      },
    ]);
  });

  it("goes on after a question left without an answer, which nothing can quote", async () => {
    const { db, product, depth } = await scene();
    const q = (question: string) => ({ questions: [{ topic: "prices", question }] });
    const { asked } = await eve.propose(db, modeler, product.id, q("Quanto costa al metro?"));
    expect(await code(eve.dismiss(db, sales, String(asked[0])))).toBe("forbidden");
    await eve.dismiss(db, modeler, String(asked[0]));
    const from = { ...depth, sources: [{ questionId: asked[0], quote: "100" }] };
    expect((await eve.propose(db, modeler, product.id, { proposals: [from] })).refused).toHaveLength(1);
    expect((await eve.propose(db, modeler, product.id, q("C'è un minimo d'ordine?"))).asked).toHaveLength(1);
  });
});
