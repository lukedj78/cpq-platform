// The second sector (Fetta A): a product from an Industry Pack goes the whole way to a quote,
// on the same engine, services and tables as the first one.
import { describe, expect, it } from "vitest";
import { configurationService as c } from "../src/configurations.ts";
import { modelService as m } from "../src/models.ts";
import { quoteService as q } from "../src/quotes.ts";
import { code, line, modeler, owner, sales, setup } from "./harness.ts";

const date = "2026-12-19";

describe("industry packs", () => {
  it("lists the packs of more than one sector", async () => {
    const sectors = new Set((await m.listPacks(await setup(), modeler)).map((p) => p.sector));
    expect([...sectors].sort()).toEqual(["serramenti", "tende-pergole"]);
  });

  it.each([
    ["serramenti/finestra", { tipologia: "due_ante", materiale: "pvc", larghezza: 1400, altezza: 1600 }],
    ["tende-pergole/tenda_pergola", undefined],
  ] as const)(
    "%s: from pack to published version, and to a quote when a configuration is given",
    async (packId, selections) => {
      const db = await setup();
      const product = await m.createFromPack(db, modeler, { configuratorId: await line(db), packId });
      const draft = await m.getDraft(db, modeler, product.id);
      expect(draft.publishable).toBe(true);
      expect(draft.commandCount).toBeGreaterThan(5);
      expect(await code(m.createFromPack(db, modeler, { configuratorId: await line(db), packId }))).toBe("conflict");

      await m.requestReview(db, modeler, product.id);
      await m.approve(db, owner, product.id);
      const v1 = await m.publish(db, modeler, product.id);
      if (!selections) return;

      const cfg = await c.save(db, sales, { versionId: v1.id, date, input: { name: "Villa Bianchi", selections } });
      expect(cfg.status).toBe("valid");
      const created = await q.create(db, sales, { configurationId: cfg.id, date, issuer: { name: "Serramenti Srl" } });
      const quote = await q.get(db, sales, created.id);
      expect(quote.reproducible).toBe(true);
      expect(BigInt(quote.breakdown.gross)).toBeGreaterThan(0n);
      expect(quote.breakdown.priceListId).toBe("listino_finestre");
    },
  );

  it("undo works on a pack like on any other change", async () => {
    const db = await setup();
    const product = await m.createFromPack(db, modeler, {
      configuratorId: await line(db),
      packId: "serramenti/finestra",
      name: "Finestre Aurora",
    });
    expect(product.name).toBe("Finestre Aurora");
    const before = await m.getDraft(db, modeler, product.id);
    const after = await m.undo(db, modeler, product.id);
    expect(after.commandCount).toBe(before.commandCount - 1);
    expect(after.document.priceLists.length).toBe(before.document.priceLists.length - 1);
    expect(
      await code(m.createFromPack(db, sales, { configuratorId: await line(db), packId: "serramenti/finestra" })),
    ).toBe("forbidden");
    expect(await code(m.createFromPack(db, modeler, { configuratorId: await line(db), packId: "nope" }))).toBe(
      "not_found",
    );
  });
});
