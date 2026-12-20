/**
 * buildScene (ADR 0018): the pergola of the "Tende e pergole" pack drawn from describeVisual and the
 * pack's part library. Deterministic, placeholders for open choices, changes found by key; and the
 * part library checks of validatePack, each on the real pack with one fault.
 */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compile } from "../src/engine.ts";
import { type PackCheckId, type PackReport, validatePack } from "../src/pack.ts";
import { buildScene, diffScenes, type PartLibrary, PartLibrarySchema, partsOfModel } from "../src/scene.ts";
import type { Selections } from "../src/schema.ts";
import { describeVisual, type VisualDescription } from "../src/visual.ts";

const dir = new URL("../sectors/json/tende-pergole/", import.meta.url).pathname;
const files = Object.fromEntries(readdirSync(dir).map((f) => [f, readFileSync(dir + f, "utf8")]));
const model = JSON.parse(files["tenda_pergola.model.json"]!);
const library: PartLibrary = PartLibrarySchema.parse(JSON.parse(files["tenda_pergola.parts.json"]!));
const cm = compile(model);

const describe3d = (sel: Selections) => {
  const d = describeVisual(cm, sel);
  if ("error" in d) throw new Error(d.error);
  return d as VisualDescription;
};
const bio: Selections = {
  prodotto: "pergola_bioclimatica",
  montaggio: "autoportante",
  larghezza: 4000,
  sporgenza: 3500,
  altezza: 2500,
  colore_struttura: "grigio_7016",
};

describe("buildScene", () => {
  it("draws every part of a complete configuration, the same way every time", () => {
    const a = buildScene(describe3d(bio), library);
    const b = buildScene(describe3d({ ...bio }), library);
    expect(a).toEqual(b);
    expect(a.missing).toEqual([]);
    expect(a.unknownMaterials).toEqual([]);
    const count = (part: string) => a.meshes.filter((m) => m.part === part).length;
    expect(count("post")).toBe(4); // free-standing: 2 × (bays + 1)
    expect(count("louvre")).toBe(21); // floor(3500 / 160), one bay
    expect(a.meshes.find((m) => m.part === "post")?.material).toBe("grigio_7016");
    expect(a.bounds.max[0] - a.bounds.min[0]).toBeCloseTo(4, 3); // metres
  });

  it("puts every number on a 0.1 mm grid", () => {
    for (const m of buildScene(describe3d(bio), library).meshes)
      for (const v of [...m.size, ...m.at]) expect(Math.round(v * 10000)).toBeCloseTo(v * 10000, 6);
  });

  it("draws a part that waits for a choice as a placeholder, never a guess", () => {
    const s = buildScene(
      describe3d({ prodotto: "pergola_tenda", montaggio: "parete", larghezza: 6000, sporgenza: 4000, altezza: 2600 }),
      library,
    );
    const cloth = s.meshes.filter((m) => m.part === "fabric");
    expect(cloth.length).toBeGreaterThan(0);
    expect(cloth.every((m) => m.pending && m.material === "pending")).toBe(true);
    expect(s.materials.pending).toBeDefined();
  });

  it("finds the parts a wider pergola adds", () => {
    const d = diffScenes(
      buildScene(describe3d(bio), library),
      buildScene(describe3d({ ...bio, larghezza: 5500 }), library),
    );
    expect(d.added.some((k) => k.startsWith("post["))).toBe(true);
    // Two bays stand on their own posts: the centre post of a single span goes.
    expect(d.removed).toEqual(["centre_post/0"]);
  });

  it("reports a part the library cannot draw", () => {
    const { post: _post, ...rest } = library.parts;
    const s = buildScene(describe3d(bio), { ...library, parts: rest });
    expect(s.missing).toContain("post");
  });

  it("covers every part the model can emit", () => {
    expect(partsOfModel(model).filter((p) => !(p in library.parts))).toEqual([]);
  });
});

// biome-ignore lint/suspicious/noExplicitAny: test fixtures edit raw JSON freely
type Json = any;
const PARTS = "tenda_pergola.parts.json";
const broken = (change: (j: Json) => unknown) => {
  const j = JSON.parse(files[PARTS]!);
  const out = change(j);
  return { ...files, [PARTS]: JSON.stringify(out === undefined ? j : out) };
};
const run = (f: Record<string, string>) => validatePack(f, { date: "2026-12-20", walks: 40 }).report;
const codes = (r: PackReport, check: PackCheckId) => r.findings.filter((f) => f.check === check).map((f) => f.code);

describe("validatePack: the part library", () => {
  it("a library that breaks its schema", () => {
    const r = run(
      broken((j) => {
        j.parts.post[0].shape = "sphere";
      }),
    );
    expect(r.ok).toBe(false);
    expect(codes(r, "parts.schema")).toContain("schema");
  });
  it("a library for another product", () => {
    expect(
      codes(
        run(
          broken((j) => {
            j.product = "finestra";
          }),
        ),
        "parts.schema",
      ),
    ).toEqual(["parts_product"]);
  });
  it("a part of the model with no entry", () => {
    const r = run(broken((j) => void delete j.parts.louvre));
    expect(r.ok).toBe(false);
    expect(codes(r, "scene.parts")).toContain("parts_missing");
  });
  it("a primitive that cannot be measured on a complete configuration, with an example", () => {
    const r = run(
      broken((j) => {
        j.parts.post[0].size[0] = { k: "ref", id: "nowhere" };
      }),
    );
    expect(r.ok).toBe(false);
    const f = r.findings.find((x) => x.code === "scene_failed");
    expect(f?.file).toBe(PARTS);
    expect(String(f?.params?.example)).toMatch(/ = /);
  });
  it("a colour with no material is a warning: drawn as a placeholder", () => {
    const r = run(broken((j) => void delete j.materials.corten));
    expect(r.ok).toBe(true);
    expect(codes(r, "scene.parts")).toEqual(["scene_material"]);
  });
  it("a library nobody lists in pack.json", () => {
    const manifest = JSON.parse(files["pack.json"]!);
    delete manifest.products[0].parts;
    const r = run({ ...files, "pack.json": JSON.stringify(manifest) });
    expect(codes(r, "files.expected")).toEqual(["file_unexpected"]);
  });
});
