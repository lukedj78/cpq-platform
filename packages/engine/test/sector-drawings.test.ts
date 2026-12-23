/** The drawings the built-in packs come with (F3.8): whole, on their sheet and in step with the 3D, whatever is chosen. */
import { describe, expect, it } from "vitest";
import { findPack } from "../sectors/packs.ts";
import { type DrawingShape, drawingOf } from "../src/drawing.ts";
import { compile, evaluate } from "../src/engine.ts";
import type { Selections } from "../src/schema.ts";
import { describeVisual } from "../src/visual.ts";
import { randomWalk } from "../src/walk.ts";

const product = (id: string) => {
  const pack = findPack(id);
  if (!pack) throw new Error(`no product ${id}`);
  return compile(pack.document.model);
};
type Rect = Extract<DrawingShape, { k: "rect" }>;
const rects = (cm: ReturnType<typeof product>, s: Selections, kind: "plan" | "elevation", tone?: string) =>
  (drawingOf(cm, s)
    ?.views.find((v) => v.kind === kind)
    ?.shapes.filter((x) => x.k === "rect" && x.tone === tone) ?? []) as Rect[];
const posts = (cm: ReturnType<typeof product>, s: Selections) => {
  const visual = describeVisual(cm, s);
  if ("error" in visual) throw new Error("the choices do not hold together");
  return visual.parts.filter((p) => p.part === "post").length;
};

describe("the drawings of the built-in packs", () => {
  it.each([
    ["serramenti/finestra", ["elevation"]],
    ["tende-pergole/tenda_pergola", ["plan", "elevation"]],
    ["tende-pergole/pb_300", ["plan", "elevation"]],
  ])("%s: whole and near its sheet for any finished configuration", (id, kinds) => {
    const cm = product(id);
    let finished = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = randomWalk(cm, seed * 7919).steps.at(-1)?.selections ?? {};
      if (!evaluate(cm, s).status.startsWith("valid")) continue;
      finished++;
      const drawing = drawingOf(cm, s);
      expect(drawing?.views.map((v) => v.kind)).toEqual(kinds);
      expect(drawing?.complete, JSON.stringify(s)).toBe(true);
      for (const { size, shapes, clipped } of drawing?.views ?? []) {
        expect(clipped).toBe(false);
        if (!size) throw new Error("no sheet");
        // Outside its edges there is only what stands round the product: a wall, a fly screen, a side closure.
        for (const x of shapes) {
          if (x.k !== "rect" || x.tone === "muted" || x.tone === "dashed") continue;
          const where = JSON.stringify([x, s]);
          expect(x.w > 0 && x.h > 0 && x.x >= -0.01 && x.y >= -0.01, where).toBe(true);
          expect(x.x + x.w <= size.w + 0.01 && x.y + x.h <= size.h + 0.01, where).toBe(true);
        }
      }
    }
    expect(finished).toBeGreaterThan(20);
  });

  it("a window shows a leaf for each sash, on both sides of the middle", () => {
    const cm = product("serramenti/finestra");
    // The frame, then the sashes.
    expect(rects(cm, {}, "elevation").map((x) => [x.x, x.w])).toEqual([
      [0, 1200],
      [40, 560],
      [600, 560],
    ]);
    const sliding = rects(cm, { tipologia: "scorrevole", larghezza: 2400, apertura: "scorrevole" }, "elevation");
    const [, left, right] = sliding as [Rect, Rect, Rect];
    // They run one over the other in the middle, and close the opening between them.
    expect(left.x + left.w).toBeGreaterThan(right.x);
    expect(right.x + right.w).toBe(2400 - left.x);
  });

  it("a pergola has in the plan the posts it has in 3D", () => {
    const pergola = product("tende-pergole/tenda_pergola");
    const choices: Selections[] = [{}, { montaggio: "parete" }, { larghezza: 9000 }];
    for (const s of [...choices, { larghezza: 9000, montaggio: "parete" }])
      expect(rects(pergola, s, "plan", "solid")).toHaveLength(posts(pergola, s));
    const pb300 = product("tende-pergole/pb_300");
    for (const installazione of ["autoportante", "addossata", "incasso"]) {
      const s = { larghezza: 3000, installazione };
      expect(rects(pb300, s, "plan", "solid")).toHaveLength(posts(pb300, s));
    }
    expect(posts(pb300, { larghezza: 3000, installazione: "addossata" })).toBe(2);
  });
});
