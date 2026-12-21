import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compile } from "../src/engine.ts";
import { buildScene, PartLibrarySchema } from "../src/scene.ts";
import { describeVisual, type VisualDescription } from "../src/visual.ts";

const dir = new URL("../sectors/json/serramenti/", import.meta.url).pathname;
const files = Object.fromEntries(readdirSync(dir).map((f) => [f, readFileSync(dir + f, "utf8")]));
const cm = compile(JSON.parse(files["finestra.model.json"]!));
const library = PartLibrarySchema.parse(JSON.parse(files["finestra.parts.json"]!));

describe("serramenti: the window in 3D", () => {
  it("draws a two-sash window: frame, both sashes with their handles, the glass", () => {
    const d = describeVisual(cm, {
      tipologia: "due_ante",
      materiale: "pvc",
      profilo: "pvc_70",
      larghezza: 1200,
      altezza: 1400,
      apertura: "anta_ribalta",
      maniglia: "standard",
      colore_esterno: "grigio_7016",
    });
    if ("error" in d) throw new Error(d.error);
    const s = buildScene(d as VisualDescription, library);
    expect(s.missing).toEqual([]);
    expect(s.unknownMaterials).toEqual([]);
    const count = (part: string) => s.meshes.filter((m) => m.part === part).length;
    expect(count("frame")).toBe(4);
    expect(count("sash")).toBe(10); // 2 × (4 sides + handle)
    expect(count("glazing")).toBe(1);
    expect(s.meshes.find((m) => m.part === "frame")?.material).toBe("grigio_7016");
    expect(s.bounds.max[0] - s.bounds.min[0]).toBeCloseTo(1.2, 3);
    expect(s.bounds.max[1] - s.bounds.min[1]).toBeCloseTo(1.4, 3);
  });
});
