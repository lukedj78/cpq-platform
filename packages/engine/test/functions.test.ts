/**
 * Built-in functions (roadmap F1.2.4): round, ceilTo, floorTo and clamp next to min, max, ceil,
 * floor and abs. Pure and deterministic, checked by type, and sound when the engine narrows.
 */
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { E, type Expr } from "../src/ast.ts";
import { availableValues, checkExpression, compile, evaluate } from "../src/engine.ts";
import type { ProductModelInput } from "../src/schema.ts";

const withFormula = (expr: Expr, constraint?: Expr): ProductModelInput => ({
  schemaVersion: 1,
  id: "bar",
  version: 1,
  label: "Bar",
  attributes: [{ id: "x", type: "integer", min: -5000, max: 5000 }],
  formulas: [{ id: "f", label: "f", expr }],
  constraints: constraint ? [{ id: "c", severity: "hard", expr: constraint, message: "c" }] : [],
});

const resultOf = (expr: Expr, x: number) => {
  const ev = evaluate(compile(withFormula(expr)), { x });
  return ev.formulas.f;
};

describe("built-in functions", () => {
  it("round halves away from zero", () => {
    const f = E.fn("round", E.div("x", 10));
    expect([25, 24, -25, -24, 0].map((x) => resultOf(f, x))).toEqual([3, 2, -3, -2, 0]);
  });

  it("ceilTo and floorTo round to a step", () => {
    expect(resultOf(E.fn("ceilTo", "x", 50), 1201)).toBe(1250);
    expect(resultOf(E.fn("ceilTo", "x", 50), 1250)).toBe(1250);
    expect(resultOf(E.fn("floorTo", "x", 50), 1249)).toBe(1200);
    expect(resultOf(E.fn("floorTo", "x", 50), -1)).toBe(-50);
  });

  it("clamp keeps a value between two bounds", () => {
    const f = E.fn("clamp", "x", 100, 900);
    expect([50, 500, 1000].map((x) => resultOf(f, x))).toEqual([100, 500, 900]);
  });

  it("checks arguments", () => {
    const cm = compile(withFormula(E.ref("x")));
    expect(checkExpression(cm, E.fn("round", "x", 2))).toEqual({ ok: false, message: "round takes one argument" });
    expect(checkExpression(cm, E.fn("ceilTo", "x", "x"))).toMatchObject({ ok: false });
    expect(checkExpression(cm, E.fn("ceilTo", "x", 0))).toMatchObject({ ok: false });
    expect(checkExpression(cm, E.fn("clamp", "x", 1))).toEqual({
      ok: false,
      message: "clamp takes a value, a minimum and a maximum",
    });
    expect(checkExpression(cm, E.fn("clamp", "x", 1, 9))).toEqual({ ok: true, type: "number" });
  });

  it("never narrows away a value that satisfies the constraint", () => {
    const fns: [string, Expr][] = [
      ["round", E.fn("round", E.div("x", 100))],
      ["ceilTo", E.fn("ceilTo", "x", 250)],
      ["floorTo", E.fn("floorTo", "x", 250)],
      ["clamp", E.fn("clamp", "x", -1000, 1000)],
    ];
    fc.assert(
      fc.property(
        fc.constantFrom(...fns),
        fc.integer({ min: -5000, max: 5000 }),
        fc.integer({ min: -60, max: 60 }),
        ([, f], lo, width) => {
          const hi = lo + Math.abs(width) * 50;
          const cm = compile(withFormula(f, E.and(E.cmp(">=", f, lo), E.cmp("<=", f, hi))));
          const range = availableValues(cm, {}).attributes.find((a) => a.id === "x")!.range!;
          // Every x the constraint accepts stays inside the narrowed range.
          for (let x = -5000; x <= 5000; x += 7) {
            const v = evaluate(cm, { x });
            if (v.status === "invalid") continue;
            if (x < range.min || x > range.max) return false;
          }
          return true;
        },
      ),
      { numRuns: 60, seed: 42 },
    );
  });
});
