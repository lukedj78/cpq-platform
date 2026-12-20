// Configurators (D43, D44): product lines that start from an Industry Pack sector and hold products.
import { describe, expect, it } from "vitest";
import { configuratorService as k, sectors } from "../src/configurators.ts";
import { modelService as m } from "../src/models.ts";
import { code, ctx, modeler, owner, sales, setup } from "./harness.ts";

describe("configurators", () => {
  it("lists the Industry Pack sectors with their templates", () => {
    expect(
      sectors()
        .map((s) => s.id)
        .sort(),
    ).toEqual(["serramenti", "tende-pergole"]);
  });

  it("holds products, each with its latest published version", async () => {
    const db = await setup();
    const pergole = await k.create(db, modeler, { name: "Pergole", sector: "tende-pergole" });
    const vuoto = await k.create(db, modeler, { name: "Su misura", sector: null });
    const pergola = await m.createFromPack(db, modeler, {
      configuratorId: pergole.id,
      packId: "tende-pergole/tenda_pergola",
    });
    await m.requestReview(db, modeler, pergola.id);
    await m.approve(db, owner, pergola.id);
    await m.publish(db, modeler, pergola.id);
    await m.createProduct(db, modeler, { configuratorId: vuoto.id, key: "porta", name: "Porta" });

    const list = await k.list(db, sales);
    expect(list.map((c) => [c.name, c.sector, c.products.map((p) => [p.name, p.published])])).toEqual([
      ["Pergole", "tende-pergole", [[pergola.name, 1]]],
      ["Su misura", null, [["Porta", null]]],
    ]);
  });

  it("starts a product only from its own sector's templates", async () => {
    const db = await setup();
    const pergole = await k.create(db, modeler, { name: "Pergole", sector: "tende-pergole" });
    expect(
      await code(m.createFromPack(db, modeler, { configuratorId: pergole.id, packId: "serramenti/finestra" })),
    ).toBe("invalid");
  });

  it("refuses a duplicate name, an unknown sector, a seller, and another tenant's configurator", async () => {
    const db = await setup();
    const pergole = await k.create(db, modeler, { name: "Pergole", sector: "tende-pergole" });
    expect(await code(k.create(db, modeler, { name: " Pergole ", sector: null }))).toBe("conflict");
    expect(await code(k.create(db, modeler, { name: "Mobili", sector: "mobili" }))).toBe("not_found");
    expect(await code(k.create(db, sales, { name: "Mobili", sector: null }))).toBe("forbidden");
    const other = ctx("u-other", "owner", "org-b");
    expect(await k.list(db, other)).toEqual([]);
    expect(await code(m.createProduct(db, other, { configuratorId: pergole.id, key: "porta", name: "Porta" }))).toBe(
      "not_found",
    );
  });
});
