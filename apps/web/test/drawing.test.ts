import { compile, drawingOf, ProductModelSchema, parseDrawing, writeDrawing } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import {
  attributesOf,
  checkDrawing,
  SNIPPETS,
  sampleOf,
  snippetsOf,
  startingView,
  withLine,
  withView,
} from "@/lib/model/drawing";

const model = ProductModelSchema.parse({
  schemaVersion: 1,
  id: "wardrobe",
  version: 1,
  label: "Wardrobe",
  attributes: [
    { id: "quantity", type: "integer", min: 1, max: 50 },
    { id: "width", type: "quantity", unit: "cm", min: 50, max: 300 },
    { id: "depth", type: "quantity", unit: "mm", min: 300, max: 800 },
    { id: "height", type: "quantity", unit: "mm", min: 1000, max: 2600 },
    { id: "doors", type: "enum", options: [{ id: "one" }, { id: "two" }] },
    { id: "colour", type: "enum", options: [{ id: "white" }, { id: "oak" }] },
  ],
  formulas: [{ id: "shelves", expr: { k: "arith", op: "/", a: { k: "ref", id: "height" }, b: { k: "lit", v: 400 } } }],
});
const cm = compile(model);
const problem = (text: string) => checkDrawing(model, cm, text).problem;

describe("writing a drawing", () => {
  it("starts from the model's own lengths, in millimetres", () => {
    const plan = startingView(model, "plan");
    expect(writeDrawing({ views: [plan] })).toBe(
      "view plan width * 10 × depth {\n  rect width * 10 × depth\n  dimension width * 10, depth\n}",
    );
    expect(writeDrawing({ views: [startingView(model, "elevation")] })).toContain("view elevation width * 10 × height");
    const bare = { ...model, attributes: model.attributes.filter((a) => a.type === "enum") };
    expect(writeDrawing({ views: [startingView(bare, "plan")] })).toContain("view plan 1000 × 1000 {");
  });

  it("says what is wrong, and where", () => {
    expect(problem("view plan width × depth {\n  rect widht × 3\n}")).toMatchObject({
      code: "unknown_name",
      found: "widht",
      from: 33,
      instead: expect.arrayContaining(["width"]),
    });
    expect(problem("view plan width × doors {\n}")).toMatchObject({ code: "needs_number", found: "doors" });
    expect(problem("view plan 1 × 1 {\n  if width: rect 1 × 1\n}")).toMatchObject({ code: "needs_yes_no" });
    expect(problem("view plan 1 × 1 {\n  blob\n}")).toMatchObject({ code: "unknown_shape", found: "blob" });
    // An option by its bare name, as in a condition.
    expect(checkDrawing(model, cm, "view plan 1 × 1 {\n  if doors = two: rect 1 × 1\n}").drawing).toBeDefined();
  });

  it("offers lines that all make sense, each in its view", () => {
    const view = startingView(model, "plan");
    let text = withView(withView("", view), startingView(model, "elevation"));
    const lines = snippetsOf(view, "note");
    for (const s of SNIPPETS) {
      const next = withLine(text, "plan", lines[s], null);
      expect(next.text.slice(next.from, next.to)).toBe(lines[s]);
      text = next.text;
    }
    const read = checkDrawing(model, cm, text);
    expect(read.problem).toBeUndefined();
    expect(read.drawing?.views.map((v) => v.items.length)).toEqual([2 + SNIPPETS.length, 2]);
    // Under the caret, when it is on one of the view's lines.
    const at = withLine(text, "plan", "circle 5", text.indexOf("rect"));
    expect(at.text.split("\n")[2]).toBe("  circle 5");
    // In an empty view, on a line of its own.
    expect(withLine("view plan 1 × 1 {\n}", "plan", "circle 5", null).text).toBe("view plan 1 × 1 {\n  circle 5\n}");
  });

  it("tries it with values that draw something, only for what it uses", () => {
    const read = parseDrawing('view plan width * 10 × shelves {\n  if doors = "two": rect 1 × 1\n}');
    if (!read.ok) throw new Error(read.problem);
    const uses = attributesOf(model, read.drawing);
    expect([...uses]).toEqual(["width", "height", "doors"]);
    const sample = sampleOf(model, cm, uses);
    expect(sample).toEqual({ width: 175, height: 1800, doors: "one" });
    expect(drawingOf(compile({ ...model, drawing: read.drawing }), sample)?.complete).toBe(true);
  });
});
