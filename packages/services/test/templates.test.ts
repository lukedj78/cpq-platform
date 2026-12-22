// A template starts more than one product (Luca, 2026-12-22): the code is the template's or carries it before a "_".
import { describe, expect, it } from "vitest";
import { modelService as m } from "../src/models.ts";
import { sceneService as scene } from "../src/scene.ts";
import { freeTemplateKey, templateOf } from "../src/templates.ts";
import { code, line, modeler, setup } from "./harness.ts";

describe("templates", () => {
  it("finds the template a code comes from, the longest that fits", () => {
    expect(templateOf("finestra", ["finestra", "finestra_doppia"])).toBe("finestra");
    expect(templateOf("finestra_2", ["finestra", "finestra_doppia"])).toBe("finestra");
    expect(templateOf("finestra_doppia_3", ["finestra", "finestra_doppia"])).toBe("finestra_doppia");
    expect(templateOf("porta", ["finestra"])).toBeNull();
    expect(freeTemplateKey("finestra", new Set())).toBe("finestra");
    expect(freeTemplateKey("finestra", new Set(["finestra", "finestra_2"]))).toBe("finestra_3");
  });

  it("starts a second product from the same template, with its prices and its 3D", async () => {
    const db = await setup();
    const configuratorId = await line(db, "tende-pergole");
    const packId = "tende-pergole/tenda_pergola";
    await m.createFromPack(db, modeler, { configuratorId, packId });
    expect(await code(m.createFromPack(db, modeler, { configuratorId, packId }))).toBe("conflict");
    expect(await code(m.createFromPack(db, modeler, { configuratorId, packId, key: "porta" }))).toBe("invalid");

    const offered = (await m.listPacks(db, modeler)).find((p) => p.id === packId);
    expect(offered?.freeKey).toBe("tenda_pergola_2");
    const second = await m.createFromPack(db, modeler, { configuratorId, packId, key: offered?.freeKey });
    expect(second.key).toBe("tenda_pergola_2");
    const draft = await m.getDraft(db, modeler, second.id);
    expect(draft.document.model.id).toBe("tenda_pergola_2");
    expect(draft.document.priceLists.length).toBeGreaterThan(0);
    expect(draft.document.priceLists.every((l) => l.productId === "tenda_pergola_2")).toBe(true);
    expect((await scene.partLibrary(db, modeler, second.id))?.product).toBe("tenda_pergola");
  });
});
