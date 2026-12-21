// The part library a product's 3D view draws with (ADR 0018, board G26): it comes from the pack the
// product was made from, at that version; a product with no pack has none (the 2D drawing stays).
import { schema, withTenant } from "@cpq-platform/db";
import { builtInPacks } from "@cpq-platform/engine/packs";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { modelService as m } from "../src/models.ts";
import { libraryInFiles, sceneService as scene } from "../src/scene.ts";
import { ctx, line, modeler, sales, setup } from "./harness.ts";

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

  it("draws a window made from Serramenti v2, which had no drawing, with v3's: the same model, the drawing added", async () => {
    const db = await setup();
    const product = await m.createFromPack(db, modeler, {
      configuratorId: await line(db),
      packId: "serramenti/finestra",
    });
    await withTenant(db, { organizationId: "org-a" }, (tx) =>
      tx.update(schema.products).set({ sourcePack: "serramenti@2" }).where(eq(schema.products.id, product.id)),
    );
    expect(Object.keys((await scene.partLibrary(db, sales, product.id))?.parts ?? {})).toContain("frame");
    // A model the later version changed is not drawn with that version's parts.
    await withTenant(db, { organizationId: "org-a" }, (tx) =>
      tx.update(schema.products).set({ sourcePack: "serramenti@1" }).where(eq(schema.products.id, product.id)),
    );
    expect(await scene.partLibrary(db, sales, product.id)).toBeNull();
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
