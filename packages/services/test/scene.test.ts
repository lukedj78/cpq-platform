// The part library a product's 3D view draws with (ADR 0018, board G26): it comes from the pack the
// product was made from, at that version; a product with no pack has none (the 2D drawing stays).
import { schema, withTenant } from "@cpq-platform/db";
import { builtInPacks } from "@cpq-platform/engine/packs";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { modelService as m } from "../src/models.ts";
import { libraryInFiles, sceneService as scene } from "../src/scene.ts";
import { ctx, line, modeler, owner, sales, setup } from "./harness.ts";

const pergola = builtInPacks.find((p) => p.id === "tende-pergole")!;

describe("sceneService.partLibrary", () => {
  it("reads the library of the pack a product came from", async () => {
    const db = await setup();
    const product = await m.createFromPack(db, modeler, {
      configuratorId: await line(db),
      packId: "tende-pergole/tenda_pergola",
    });
    const lib = await scene.partLibrary(db, sales, product.id);
    expect(lib?.product).toBe("tenda_pergola");
    expect(Object.keys(lib?.parts ?? {})).toContain("post");
  });

  it("reads it at the version the product came from, also once the built-in pack moved on", async () => {
    const db = await setup();
    const product = await m.createFromPack(db, modeler, {
      configuratorId: await line(db),
      packId: "tende-pergole/tenda_pergola",
    });
    await withTenant(db, { organizationId: "org-a" }, (tx) =>
      tx.update(schema.products).set({ sourcePack: "tende-pergole@1" }).where(eq(schema.products.id, product.id)),
    );
    expect(Object.keys((await scene.partLibrary(db, sales, product.id))?.parts ?? {})).toContain("post");
  });

  it("draws a window whose pack version had no drawing, or that predates keeping its source, with the pack's", async () => {
    const db = await setup();
    const product = await m.createFromPack(db, modeler, {
      configuratorId: await line(db),
      packId: "serramenti/finestra",
    });
    for (const source of ["serramenti@1", "serramenti@2", null]) {
      await withTenant(db, { organizationId: "org-a" }, (tx) =>
        tx.update(schema.products).set({ sourcePack: source }).where(eq(schema.products.id, product.id)),
      );
      expect(Object.keys((await scene.partLibrary(db, sales, product.id))?.parts ?? {})).toContain("frame");
    }
    // A picture the tenant changed is not drawn with the pack's parts.
    await m.applyCommand(db, modeler, product.id, {
      type: "visual.set",
      visual: { kind: "window", units: "mm", nodes: [{ id: "frame", part: "frame", params: {} }] },
    });
    expect(await scene.partLibrary(db, sales, product.id)).toBeNull();
  });

  it("draws a saved configuration on its own version, not on what the product became", async () => {
    const db = await setup();
    const product = await m.createFromPack(db, modeler, {
      configuratorId: await line(db),
      packId: "serramenti/finestra",
    });
    const publish = async () => {
      await m.requestReview(db, modeler, product.id);
      await m.approve(db, owner, product.id);
      return (await m.publish(db, modeler, product.id)).id;
    };
    const first = await publish();
    await m.applyCommand(db, modeler, product.id, {
      type: "visual.set",
      visual: { kind: "window", units: "mm", nodes: [{ id: "frame", part: "frame", params: {} }] },
    });
    await publish();
    expect(Object.keys((await scene.partLibrary(db, sales, product.id, first))?.parts ?? {})).toContain("frame");
  });

  it("has none for a product of another tenant, or with no pack", async () => {
    const db = await setup();
    const product = await m.createFromPack(db, modeler, {
      configuratorId: await line(db),
      packId: "tende-pergole/tenda_pergola",
    });
    expect(await scene.partLibrary(db, ctx("u-other", "sales", "org-b"), product.id)).toBeNull();
    expect(await scene.partLibrary(db, sales, "no-such-product")).toBeNull();
  });
});

describe("libraryInFiles", () => {
  it("finds the library by product, and nothing for a product without one", () => {
    expect(libraryInFiles(pergola.files, "tenda_pergola")?.product).toBe("tenda_pergola");
    expect(libraryInFiles(pergola.files, "altro")).toBeNull();
    expect(libraryInFiles({}, "tenda_pergola")).toBeNull();
    expect(libraryInFiles({ ...pergola.files, "tenda_pergola.parts.json": "{" }, "tenda_pergola")).toBeNull();
  });
});
