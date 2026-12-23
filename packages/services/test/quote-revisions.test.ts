// Quote revisions (ADR 0022, board G16): a sent quote is revised into a new draft with the same number; the earlier
// revision never changes.
import { E } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { configurationService as c } from "../src/configurations.ts";
import { modelService as m } from "../src/models.ts";
import { quoteService as q } from "../src/quotes.ts";
import { publishedDoor } from "./fixtures.ts";
import { modeler, owner, sales, setup } from "./harness.ts";

const date = "2026-12-19";
const issuer = { name: "Aurora Tende e Pergole" };

async function sentQuote() {
  const db = await setup();
  const { product, v1 } = await publishedDoor(db);
  const cfg = await c.save(db, sales, {
    versionId: v1.id,
    date,
    input: { name: "Capannone Rossi", selections: { manto: "coibentato", larghezza: 4000 } },
  });
  const quote = await q.create(db, sales, { configurationId: cfg.id, date, issuer });
  await q.addPosition(db, sales, quote.id, { configurationId: cfg.id, quantity: 2 });
  await q.addExtra(db, sales, quote.id, { label: "Trasporto", amount: "10000", quantity: 1 });
  return { db, product, quote };
}

describe("quote revisions", () => {
  it("copies a sent quote into a draft with the same code, and keeps the first one as it was", async () => {
    const { db, quote } = await sentQuote();
    await expect(q.revise(db, sales, quote.id, { recalculate: false, date })).rejects.toThrow(/draft/);
    await q.record(db, sales, quote.id, "sent");
    const before = await q.get(db, sales, quote.id);

    const rev = await q.revise(db, sales, quote.id, { recalculate: false, date, note: "Aggiunto montaggio" });
    expect(rev.revision).toBe(2);
    const draft = await q.editor(db, sales, rev.id);
    expect(draft).toMatchObject({ code: before.code, revision: 2, latest: true, status: "draft" });
    expect(draft.positions.map((p) => [p.number, p.quantity, p.gross])).toEqual([
      [1, 1, "122000"],
      [2, 2, "122000"],
    ]);
    expect(draft.extras.map((e) => e.label)).toEqual(["Trasporto"]);
    expect(draft.totals.gross).toBe(before.totals.gross);

    // The draft changes; the first revision does not, and is no longer the latest.
    await q.addExtra(db, sales, rev.id, { label: "Montaggio", amount: "5000", quantity: 1 });
    const first = await q.get(db, sales, quote.id);
    expect(first).toMatchObject({ revision: 1, latest: false, reproducible: true });
    expect(first.totals.gross).toBe(before.totals.gross);
    await expect(q.revise(db, sales, quote.id, { recalculate: false, date })).rejects.toThrow(/latest/);

    // The list shows the quote once, as its latest revision.
    const list = await q.list(db, sales);
    expect(list.map((r) => [r.code, r.revision, r.status])).toEqual([[before.code, 2, "draft"]]);

    // Rev. 1 is superseded only once Rev. 2 is sent.
    let revisions = await q.revisions(db, sales, quote.id);
    expect(revisions.revisions.map((r) => [r.revision, r.status, r.note])).toEqual([
      [2, "draft", "Aggiunto montaggio"],
      [1, "sent", null],
    ]);
    await q.record(db, sales, rev.id, "sent");
    revisions = await q.revisions(db, sales, quote.id);
    expect(revisions.revisions.map((r) => r.status)).toEqual(["sent", "superseded"]);
  });

  it("recalculates each position with the product's latest version, with the same choices", async () => {
    const { db, product, quote } = await sentQuote();
    await q.record(db, sales, quote.id, "sent");
    await m.applyCommand(db, modeler, product.id, {
      type: "priceRule.add",
      priceList: "listino",
      rule: {
        type: "fixed",
        id: "coibentato",
        label: "Coibentato",
        when: E.eq("manto", "coibentato"),
        amount: "20000",
      },
    });
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    await m.publish(db, modeler, product.id);

    const rev = await q.revise(db, sales, quote.id, { recalculate: true, date: "2026-12-22" });
    const draft = await q.get(db, sales, rev.id);
    expect(draft.positions.map((p) => [p.versionNumber, p.gross, p.selections])).toEqual([
      [2, "146400", { manto: "coibentato", larghezza: 4000 }],
      [2, "146400", { manto: "coibentato", larghezza: 4000 }],
    ]);
    expect(draft).toMatchObject({ versionNumber: 2, priceDate: "2026-12-22", reproducible: true });
    const old = await q.get(db, sales, quote.id);
    expect(old.positions.map((p) => [p.versionNumber, p.gross])).toEqual([
      [1, "122000"],
      [1, "122000"],
    ]);
    const { revisions } = await q.revisions(db, sales, rev.id);
    expect(revisions.map((r) => r.positions.map((p) => p.versionNumber))).toEqual([
      [2, 2],
      [1, 1],
    ]);
  });
});
