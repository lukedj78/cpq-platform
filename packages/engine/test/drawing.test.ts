import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { E, type Expr } from "../src/ast.ts";
import { applyCommand, checkDraft, commandsFor, emptyDraft, replay } from "../src/commands.ts";
import { drawingOf } from "../src/drawing.ts";
import { parseDrawing, writeDrawing } from "../src/drawing-text.ts";
import { compile } from "../src/engine.ts";
import { diffPackUpdate, packUpdateCommands } from "../src/pack-update.ts";
import { DrawingSchema, type DrawingSpec, ProductModelSchema } from "../src/schema.ts";
import { diffVersions } from "../src/version-diff.ts";

const TEXT = `view plan width × depth scale 1:50 {
  rect width × depth
  rect 120 × 120 at corners solid
  if centre: rect 120 × 120 at mid(bottom) accent "centre post"
  line 120, 200 to width - 120, 200 muted "slats" repeat every 200
  dimension width, depth
}

view elevation width × 2000 {
  circle 40 at center dashed
  text "front" at 100, 100 muted
  rect 10 × 2000 at 0, 0 repeat bays + 1 every width / bays across
  dimension down 2000 at 50, 0
}`;
const read = (text: string): DrawingSpec => {
  const r = parseDrawing(text);
  if (!r.ok) throw new Error(`${r.problem} at ${r.from}: ${r.found}`);
  return r.drawing;
};
const modelOf = (drawing?: DrawingSpec) =>
  ProductModelSchema.parse({
    schemaVersion: 1,
    id: "shelf",
    version: 1,
    label: "Shelf",
    attributes: [
      { id: "width", type: "quantity", unit: "mm", min: 500, max: 9000 },
      { id: "depth", type: "quantity", unit: "mm", min: 200, max: 5000 },
      { id: "centre", type: "boolean" },
      { id: "at", type: "quantity", unit: "mm", min: 0, max: 100 },
    ],
    formulas: [{ id: "bays", expr: { k: "fn", f: "ceil", xs: [E.div("width", 1000)] } }],
    drawing,
  });
const draw = (text: string, choices = {}) => drawingOf(compile(modelOf(read(text))), choices);
const CHOICES = { width: 4000, depth: 1000, centre: true };

describe("a drawing as text", () => {
  it("reads the shapes and writes them back", () => {
    const drawing = read(TEXT);
    expect(DrawingSchema.parse(drawing)).toEqual(drawing);
    expect(writeDrawing(drawing)).toBe(TEXT);
    expect(read("view plan a x b*2 {\nrect a x b*2 accent at 0,0\n}")).toEqual(
      read("view plan a × (b * 2) {\n  rect a × b * 2 at 0, 0 accent\n}"),
    );
  });

  it("knows where each shape stands", () => {
    const r = parseDrawing(TEXT);
    if (!r.ok) throw new Error(r.problem);
    expect(r.items.map((v) => v.map(([a, b]) => TEXT.slice(a, b)))[1]).toEqual(
      TEXT.split("\n")
        .slice(9, 13)
        .map((l) => l.trim()),
    );
    const bays = [...r.spans].filter(([e]) => e.k === "ref" && e.id === "bays").map(([, [a, b]]) => TEXT.slice(a, b));
    expect(bays).toEqual(["bays", "bays"]);
  });

  it.each([
    ["", "view_expected", ""],
    ["rect 1 × 1", "view_expected", "rect 1 × 1"],
    ["view side 1 × 1 {\n}", "unknown_view", "side"],
    ["view plan 1 × 1 {", "unclosed_view", "view plan 1 × 1 {"],
    ["view plan 1 × 1 {\nview elevation 1 × 1 {", "unclosed_view", "view plan 1 × 1 {"],
    ["view plan 1 × 1 {\n}\nview plan 1 × 1 {\n}", "view_twice", "plan"],
    ["view plan 1 × 1 scale 2:1 {\n}", "unexpected", ":"],
    ["view plan 1 × 1 {\n square 3\n}", "unknown_shape", "square"],
    ["view plan 1 × 1 {\n rect 3\n}", "unfinished", ""],
    ["view plan 1 × 1 {\n rect 3 × \n}", "unfinished", ""],
    ["view plan 1 × 1 {\n rect (3 × 3\n}", "unfinished", ""],
    ["view plan 1 × 1 {\n rect 3 × 3 pink\n}", "unexpected", "pink"],
    ["view plan 1 × 1 {\n rect 3 × 3 solid muted\n}", "unexpected", "muted"],
    ["view plan 1 × 1 {\n rect 3 × 3 at mid(front)\n}", "unexpected", "front"],
    ['view plan 1 × 1 {\n text "a at 1, 1\n}', "unclosed_text", '"a at 1, 1'],
    ["view plan 1 × 1 {\n dimension 3 solid\n}", "unexpected", "solid"],
    ["view plan 1 × 1 {\n rect sqrt(3) × 3\n}", "unknown_function", "sqrt"],
  ])("says what is wrong in %j", (text, problem, found) => {
    expect(parseDrawing(text)).toMatchObject({ ok: false, problem, found });
  });

  it("gives back any schema it is given", () => {
    const expr: fc.Arbitrary<Expr> = fc.oneof(
      fc.constantFrom("width", "at", "x", "solid", "if", "and").map((id) => E.ref(id)),
      fc.integer({ min: -50, max: 5000 }).map((v) => E.lit(v)),
      fc.constantFrom(E.mul("width", 2), E.sub("to", E.sub(1, "x")), E.if(E.eq("kind", "a: b"), "every", 3)),
    );
    const point = fc.record({ x: expr, y: expr });
    const place = fc.oneof(
      point.map((p) => ({ k: "point", ...p })),
      fc.constantFrom({ k: "corners" }, { k: "center" }, { k: "mid", side: "left" }),
    );
    const maybe = <T>(a: fc.Arbitrary<T>) => fc.option(a, { nil: undefined });
    const when = maybe(fc.constantFrom<Expr>(E.eq("kind", "a: b"), E.ref("centre"), E.sum("set", { at: 1 })));
    const words = fc.string({ minLength: 1, maxLength: 20 }).filter((s) => s.trim() !== "");
    const look = {
      when,
      tone: maybe(fc.constantFrom("solid", "muted", "accent", "dashed")),
      label: maybe(words),
      repeat: maybe(fc.record({ count: maybe(expr), every: expr, along: fc.constantFrom("x", "y") })),
    };
    const item = fc.oneof(
      fc.record({ k: fc.constant("rect"), w: expr, h: expr, at: maybe(place), ...look }),
      fc.record({ k: fc.constant("circle"), d: expr, at: maybe(place), ...look }),
      fc.record({ k: fc.constant("line"), from: point, to: point, ...look }),
      fc.record({ k: fc.constant("text"), text: words, at: point, ...look }),
      fc.record({ k: fc.constant("dimension"), w: expr, h: maybe(expr), at: maybe(point), when }),
      fc.record({ k: fc.constant("dimension"), h: expr, at: maybe(point), when }),
    );
    const view = (kind: string) =>
      fc.record({
        kind: fc.constant(kind),
        w: expr,
        h: expr,
        scale: maybe(fc.integer({ min: 1, max: 1000 })),
        items: fc.array(item, { maxLength: 6 }),
      });
    fc.assert(
      fc.property(fc.tuple(view("plan"), view("elevation")), (views) => {
        // Through JSON, as the model keeps it.
        const drawing = DrawingSchema.parse(JSON.parse(JSON.stringify({ views })));
        expect(read(writeDrawing(drawing))).toEqual(drawing);
      }),
      { numRuns: 500 },
    );
  });
});

describe("the drawing of a configuration", () => {
  it("puts every shape in its place, the same every time", () => {
    const d = draw(TEXT, CHOICES);
    expect(d).toEqual(draw(TEXT, { centre: true, depth: 1000, width: 4000 }));
    const plan = d?.views[0];
    expect(plan?.size).toEqual({ w: 4000, h: 1000 });
    expect(plan?.shapes.slice(0, 6)).toEqual([
      { k: "rect", x: 0, y: 0, w: 4000, h: 1000, item: 0 },
      { k: "rect", x: 0, y: 0, w: 120, h: 120, item: 1, tone: "solid" },
      { k: "rect", x: 3880, y: 0, w: 120, h: 120, item: 1, tone: "solid" },
      { k: "rect", x: 0, y: 880, w: 120, h: 120, item: 1, tone: "solid" },
      { k: "rect", x: 3880, y: 880, w: 120, h: 120, item: 1, tone: "solid" },
      { k: "rect", x: 1940, y: 880, w: 120, h: 120, item: 2, tone: "accent", label: "centre post" },
    ]);
    // Every 200 mm down to the edge.
    expect(plan?.shapes.slice(6).map((s) => s.k === "line" && s.y1)).toEqual([200, 400, 600, 800, 1000]);
    expect(plan?.notes).toEqual([{ item: 3, label: "slats", count: 5, every: 200 }]);
    expect(plan?.dimensions).toEqual([
      { item: 4, along: "x", from: 0, length: 4000 },
      { item: 4, along: "y", from: 0, length: 1000 },
    ]);
    const front = d?.views[1];
    expect(front?.shapes[0]).toMatchObject({ k: "circle", x: 2000, y: 1000, d: 40 });
    expect(front?.shapes.filter((s) => s.item === 2).map((s) => s.k === "rect" && s.x)).toEqual([
      0, 1000, 2000, 3000, 4000,
    ]);
    expect(d?.complete).toBe(true);
  });

  it("leaves out what a choice takes away, and says what a missing one keeps from being drawn", () => {
    expect(draw(TEXT, { ...CHOICES, centre: false })?.views[0]?.shapes.some((s) => s.item === 2)).toBe(false);
    const open = draw(TEXT, { width: 4000, depth: 1000 });
    expect(open?.complete).toBe(false);
    expect(open?.views[0]?.unresolved).toEqual([{ item: 2, needs: ["centre"] }]);
    const bare = draw(TEXT, {});
    expect(bare?.views.map((v) => [v.size, v.unresolved[0]?.needs])).toEqual([
      [null, ["depth", "width"]],
      [null, ["width"]],
    ]);
    // Through a formula, to the choice behind it.
    expect(draw("view plan 10 × 10 {\n  rect bays × 1\n}", {})?.views[0]?.unresolved).toEqual([
      { item: 0, needs: ["width"] },
    ]);
  });

  it("stays bounded, and never draws a size that is not one", () => {
    const many = draw("view plan 1000 × 1000 {\n  line 0, 0 to 1000, 0 repeat every 0.001\n}")?.views[0];
    expect(many?.shapes).toHaveLength(2000);
    expect(many?.clipped).toBe(true);
    const odd = draw(
      "view plan 1000 × 1000 {\n  rect 1 / 0 × 5\n  rect -5 × 5\n  rect 5 × 5 repeat every -3\n  rect 5 × 5 repeat 0 every 3\n}",
    )?.views[0];
    expect(odd?.unresolved.map((u) => u.item)).toEqual([0, 1]);
    expect(odd?.shapes.map((s) => s.item)).toEqual([2]);
    expect(drawingOf(compile(modelOf()), {})).toBeNull();
  });
});

describe("the drawing in the model", () => {
  const doc = (drawing?: DrawingSpec) => ({ model: modelOf(drawing), priceLists: [] });

  it("is checked with it, line by line", () => {
    const found = (text: string) =>
      checkDraft(doc(read(text)))
        .diagnostics.filter((d) => d.level === "error")
        .map((d) => [d.where, d.code]);
    expect(found(TEXT)).toEqual([]);
    expect(found("view plan width × centre {\n  if width: rect 1 × 1\n  line 0, 0 to gone, 0\n}")).toEqual([
      ["drawing plan", "type_error"],
      ["drawing plan:1", "type_error"],
      ["drawing plan:2", "type_error"],
    ]);
  });

  it("enters by a command, and leaves by one", () => {
    const drawing = read(TEXT);
    const set = applyCommand(doc(), { type: "drawing.set", drawing });
    expect(set).toMatchObject({ ok: true, document: { model: { drawing } } });
    if (!set.ok) return;
    const off = applyCommand(set.document, { type: "drawing.set", drawing: null });
    expect(off.ok && off.document.model.drawing).toBeUndefined();
    expect(replay(emptyDraft("shelf", ""), commandsFor(set.document))).toMatchObject({
      document: { model: { drawing } },
    });
    const twice = { views: [drawing.views[0], drawing.views[0]] } as DrawingSpec;
    expect(applyCommand(doc(), { type: "drawing.set", drawing: twice }).ok).toBe(false);
  });

  it("shows in what changed, and comes with a pack's update", () => {
    const old = doc(read("view plan width × depth {\n}"));
    const next = doc(read(TEXT));
    expect(diffVersions(old, next).changes).toMatchObject([
      { key: "drawing", kind: "drawing", change: "modified", fields: ["views"] },
    ]);
    const update = diffPackUpdate(old, next, old);
    expect(packUpdateCommands(old, update, {})).toEqual([{ type: "drawing.set", drawing: next.model.drawing }]);
    const mine = doc(read("view plan 1 × 1 {\n}"));
    expect(diffPackUpdate(old, next, mine).changes).toMatchObject([{ key: "drawing", conflict: true }]);
  });
});
