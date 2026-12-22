// Configurators (D43, D44): product lines that start from an Industry Pack sector and hold products.
import { describe, expect, it } from "vitest";
import { configuratorService as k } from "../src/configurators.ts";
import { modelService as m } from "../src/models.ts";
import { code, ctx, modeler, owner, sales, setup } from "./harness.ts";

describe("configurators", () => {
  it("lists the Industry Pack sectors with what they bring", async () => {
    const db = await setup();
    const list = await k.sectors(db, modeler);
    expect(list.map((s) => s.id).sort()).toEqual(["serramenti", "tende-pergole"]);
    for (const s of list) {
      expect(s.name).not.toBe("");
      expect(s.templates).toBeGreaterThan(0);
      expect(s.rules).toBeGreaterThan(0);
    }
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

describe("archiving and deleting (D47)", () => {
  it("archives a line with products: out of the lists and the choice, restorable, its quote still opens", async () => {
    const db = await setup();
    const pergole = await k.create(db, modeler, { name: "Pergole", sector: "tende-pergole" });
    const pergola = await m.createFromPack(db, modeler, {
      configuratorId: pergole.id,
      packId: "tende-pergole/tenda_pergola",
    });
    await m.requestReview(db, modeler, pergola.id);
    await m.approve(db, owner, pergola.id);
    await m.publish(db, modeler, pergola.id);
    expect(await k.contents(db, sales, pergole.id)).toEqual({
      products: 1,
      published: 1,
      configurations: 0,
      quotes: 0,
      onWidget: 0,
    });
    expect(await code(k.remove(db, modeler, pergole.id))).toBe("conflict");
    expect(await code(k.archive(db, sales, pergole.id))).toBe("forbidden");

    await k.archive(db, modeler, pergole.id);
    expect(await k.list(db, sales)).toEqual([]);
    const [archived] = await k.list(db, sales, { archived: true });
    expect(archived?.name).toBe("Pergole");
    expect(archived?.archived?.at).toBeInstanceOf(Date);
    expect(await m.listPublished(db, sales)).toEqual([]);
    expect(await m.listProductSummaries(db, sales)).toEqual([]);
    expect(await code(m.createProduct(db, modeler, { configuratorId: pergole.id, key: "altra", name: "Altra" }))).toBe(
      "conflict",
    );
    expect(await code(k.archive(db, modeler, pergole.id))).toBe("conflict");

    await k.restore(db, modeler, pergole.id);
    expect((await k.list(db, sales)).map((c) => c.name)).toEqual(["Pergole"]);
    expect((await m.listPublished(db, sales)).map((p) => p.productId)).toEqual([pergola.id]);
  });

  it("deletes an empty line for good, and only within its tenant", async () => {
    const db = await setup();
    const vuoto = await k.create(db, modeler, { name: "Su misura", sector: null });
    expect(await code(k.remove(db, ctx("u-other", "owner", "org-b"), vuoto.id))).toBe("not_found");
    await k.remove(db, modeler, vuoto.id);
    expect(await k.list(db, sales)).toEqual([]);
    expect(await k.list(db, sales, { archived: true })).toEqual([]);
  });
});

describe("archiving a product (D22)", () => {
  it("takes a product out of the catalogue and the choice, keeps it readable, and restores it", async () => {
    const db = await setup();
    const pergole = await k.create(db, modeler, { name: "Pergole", sector: "tende-pergole" });
    const pergola = await m.createFromPack(db, modeler, {
      configuratorId: pergole.id,
      packId: "tende-pergole/tenda_pergola",
    });
    await m.requestReview(db, modeler, pergola.id);
    await m.approve(db, owner, pergola.id);
    await m.publish(db, modeler, pergola.id);

    expect(await code(m.renameProduct(db, sales, pergola.id, "Altra"))).toBe("forbidden");
    expect(await code(m.renameProduct(db, modeler, pergola.id, "  "))).toBe("invalid");
    const renamed = await m.renameProduct(db, modeler, pergola.id, " Pergola nuova ");
    expect(renamed.document.model.label).toBe("Pergola nuova");
    expect((await m.listProducts(db, sales)).map((p) => p.name)).toEqual(["Pergola nuova"]);

    expect(await code(m.archiveProduct(db, sales, pergola.id))).toBe("forbidden");
    expect(await code(m.archiveProduct(db, ctx("u-other", "owner", "org-b"), pergola.id))).toBe("not_found");
    await m.archiveProduct(db, modeler, pergola.id);
    expect(await code(m.archiveProduct(db, modeler, pergola.id))).toBe("conflict");
    expect(await m.listProducts(db, sales)).toEqual([]);
    expect(await m.listPublished(db, sales)).toEqual([]);
    expect(await m.listProductSummaries(db, sales)).toEqual([]);
    expect((await m.getLatestVersion(db, sales, pergola.id))?.number).toBe(1);
    const [archived] = await m.listArchivedProducts(db, sales);
    expect(archived?.id).toBe(pergola.id);
    expect(archived?.archived.at).toBeInstanceOf(Date);
    expect((await k.contents(db, sales, pergole.id)).products).toBe(1);

    expect(await code(m.restoreProduct(db, sales, pergola.id))).toBe("forbidden");
    await m.restoreProduct(db, modeler, pergola.id);
    expect(await code(m.restoreProduct(db, modeler, pergola.id))).toBe("conflict");
    expect((await m.listPublished(db, sales)).map((p) => p.productId)).toEqual([pergola.id]);
    expect(await m.listArchivedProducts(db, sales)).toEqual([]);
  });
});

describe("read-only support access (board P19)", () => {
  it("reads the tenant's data but writes nothing, even below the permission check", async () => {
    const db = await setup();
    await k.create(db, modeler, { name: "Pergole", sector: "tende-pergole" });
    const support = { ...modeler, readOnly: true };
    expect((await k.list(db, support)).map((c) => c.name)).toEqual(["Pergole"]);
    expect(await code(k.create(db, support, { name: "Altro", sector: null }))).toBe("forbidden");
    // The database refuses too: a read-only transaction rejects any write a service forgot to check.
    const { withTenant, schema } = await import("@cpq-platform/db");
    const refused = await withTenant(db, { organizationId: modeler.organizationId, readOnly: true }, (tx) =>
      tx.insert(schema.configurators).values({ organizationId: modeler.organizationId, name: "X" } as never),
    ).catch((e: Error) => String((e.cause as Error | undefined)?.message ?? e.message));
    expect(refused).toMatch(/read-only transaction/);
  });
});
