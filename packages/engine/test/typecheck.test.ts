/**
 * Type checker of expressions (roadmap F1.2.2): every expression is checked against the model's
 * attributes before it runs, the visual description included, and editors can ask the type of one.
 */
import { describe, expect, it } from "vitest";
import { E } from "../src/ast.ts";
import { checkExpression, compile, validateModel } from "../src/engine.ts";
import type { ProductModelInput } from "../src/schema.ts";

const base: ProductModelInput = {
  schemaVersion: 1,
  id: "shade",
  version: 1,
  label: "Shade",
  attributes: [
    { id: "width", type: "integer", min: 500, max: 6000 },
    { id: "motor", type: "boolean" },
    { id: "fabric", type: "enum", options: [{ id: "acrylic" }, { id: "pvc" }] },
    { id: "extras", type: "multiEnum", options: [{ id: "led" }, { id: "sensor" }] },
    { id: "note", type: "string" },
  ],
  formulas: [{ id: "area", expr: E.mul(E.ref("width"), 2) }],
};

describe("checkExpression", () => {
  const cm = compile(base);

  it("names the type of each kind of expression", () => {
    expect(checkExpression(cm, E.ref("width"))).toEqual({ ok: true, type: "number" });
    expect(checkExpression(cm, E.ref("area"))).toEqual({ ok: true, type: "number" });
    expect(checkExpression(cm, E.ref("motor"))).toEqual({ ok: true, type: "boolean" });
    expect(checkExpression(cm, E.ref("fabric"))).toEqual({ ok: true, type: "option" });
    expect(checkExpression(cm, E.ref("extras"))).toEqual({ ok: true, type: "options" });
    expect(checkExpression(cm, E.ref("note"))).toEqual({ ok: true, type: "text" });
    expect(checkExpression(cm, E.count("extras"))).toEqual({ ok: true, type: "number" });
    expect(checkExpression(cm, E.and(E.eq("fabric", "pvc"), E.has("extras", "led")))).toEqual({
      ok: true,
      type: "boolean",
    });
  });

  it("rejects mismatched operands with a readable message", () => {
    expect(checkExpression(cm, E.add(E.ref("width"), E.ref("motor")))).toEqual({
      ok: false,
      message: "expected num, got bool",
    });
    expect(checkExpression(cm, E.in("motor", "x"))).toMatchObject({ ok: false });
    expect(checkExpression(cm, E.eq("fabric", "silk"))).toEqual({
      ok: false,
      message: '"silk" is not an option of fabric',
    });
    expect(checkExpression(cm, E.ref("depth"))).toEqual({ ok: false, message: 'unknown reference "depth"' });
    expect(checkExpression(cm, { k: "nope" })).toEqual({ ok: false, message: "not a valid expression" });
  });

  it("checks the expected type", () => {
    expect(checkExpression(cm, E.ref("width"), "boolean")).toEqual({
      ok: false,
      message: "expected boolean, got number",
    });
    expect(checkExpression(cm, E.cmp(">", E.ref("width"), 1000), "boolean")).toEqual({ ok: true, type: "boolean" });
  });

  it("leaves the model's diagnostics untouched", () => {
    checkExpression(cm, E.ref("depth"));
    expect(validateModel(cm).ok).toBe(true);
  });
});

describe("visual description", () => {
  it("is type-checked with the model", () => {
    const cm = compile({
      ...base,
      visual: {
        kind: "awning",
        units: "mm",
        nodes: [
          { id: "cloth", part: "cloth", when: E.ref("width"), params: { w: E.ref("width") } },
          { id: "led", part: "led", params: { on: E.ref("ghost") }, repeat: E.ref("motor") },
        ],
      },
    });
    const errors = validateModel(cm).diagnostics.filter((d) => d.code === "type_error");
    expect(errors.map((d) => [d.where, d.message])).toEqual([
      ["visual cloth", "expected bool, got num"],
      ["visual led.on", 'unknown reference "ghost"'],
      ["visual led.repeat", "expected num, got bool"],
    ]);
  });

  it("accepts a well-typed description", () => {
    const cm = compile({
      ...base,
      visual: {
        kind: "awning",
        units: "mm",
        nodes: [{ id: "cloth", part: "cloth", when: E.ref("motor"), params: { w: E.ref("width") }, repeat: E.lit(2) }],
      },
    });
    expect(validateModel(cm).ok).toBe(true);
  });
});
