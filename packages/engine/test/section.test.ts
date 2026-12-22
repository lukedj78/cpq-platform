import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compile } from "../src/engine.ts";
import { buildScene, PartLibrarySchema } from "../src/scene.ts";
import { sectionOf } from "../src/section.ts";
import { describeVisual, type VisualDescription } from "../src/visual.ts";

const dir = new URL("../sectors/json/serramenti/", import.meta.url).pathname;
const files = Object.fromEntries(readdirSync(dir).map((f) => [f, readFileSync(dir + f, "utf8")]));
const cm = compile(JSON.parse(files["finestra.model.json"] ?? "{}"));
const library = PartLibrarySchema.parse(JSON.parse(files["finestra.parts.json"] ?? "{}"));

function plan(selections: Record<string, string | number>) {
  const d = describeVisual(cm, selections);
  if ("error" in d) throw new Error(d.error);
  const s = sectionOf(buildScene(d as VisualDescription, library));
  if (!s) throw new Error("no section");
  return s;
}

describe("the plan of a product: its scene cut at mid height and seen from above (F3.8.2)", () => {
  it("draws a window's frame, sashes and glass in scale, and an arc for each sash that turns", () => {
    const s = plan({ tipologia: "due_ante", larghezza: 1200, altezza: 1400 });
    expect(s.bounds.max[0] - s.bounds.min[0]).toBe(1200);
    expect(s.height).toBe(1400);
    expect(s.cut).toBe(700);
    expect(s.shapes.filter((x) => x.scenery).length).toBeGreaterThan(0);
    expect(s.shapes.filter((x) => !x.scenery).length).toBeGreaterThan(10);
    expect(s.swings).toHaveLength(2);
    // The frame's depth, PVC 70 mm, not the handle in front of it; the leaves drawn wide open, at a right angle.
    expect(s.depth[1] - s.depth[0]).toBe(70);
    for (const w of s.swings) {
      const a = [w.closed[0] - w.pivot[0], w.closed[1] - w.pivot[1]];
      const b = [w.open[0] - w.pivot[0], w.open[1] - w.pivot[1]];
      expect(Math.abs((a[0] ?? 0) * (b[0] ?? 0) + (a[1] ?? 0) * (b[1] ?? 0))).toBeLessThan(1);
      // As a plan draws it: the leaf closed along the wall, open straight into the room, as long both ways
      // (Luca, 2026-12-22: the lines were slanted and the two arcs ended at different depths).
      expect(w.closed[1]).toBe(w.pivot[1]);
      expect(w.open[0]).toBe(w.pivot[0]);
      expect(Math.abs(w.open[1] - w.pivot[1])).toBe(Math.abs(w.closed[0] - w.pivot[0]));
    }
    expect(s.slides).toEqual([]);
  });

  it("follows the choices: one sash, a sliding window, a fixed one", () => {
    expect(plan({ tipologia: "anta_singola", larghezza: 900, altezza: 1400 }).swings).toHaveLength(1);
    const sliding = plan({ tipologia: "scorrevole", larghezza: 1600, altezza: 1400 });
    expect(sliding.swings).toEqual([]);
    expect(sliding.slides).toHaveLength(1);
    const fixed = plan({ tipologia: "fisso", larghezza: 1600, altezza: 1400 });
    expect([fixed.swings, fixed.slides]).toEqual([[], []]);
  });

  it("follows the measures, and is the same drawing for the same choices", () => {
    const narrow = plan({ tipologia: "due_ante", larghezza: 1000, altezza: 1400 });
    const wide = plan({ tipologia: "due_ante", larghezza: 1800, altezza: 1400 });
    expect(wide.bounds.max[0] - wide.bounds.min[0]).toBe(1800);
    expect(narrow.bounds.max[0] - narrow.bounds.min[0]).toBe(1000);
    expect(plan({ tipologia: "due_ante", larghezza: 1000, altezza: 1400 })).toEqual(narrow);
  });
});
