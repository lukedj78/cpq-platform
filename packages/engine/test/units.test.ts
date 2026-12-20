/**
 * Units of measure (roadmap F1.1.3): exact conversions within a dimension, never across, and the
 * model says when a unit is outside the catalogue.
 */
import { describe, expect, it } from "vitest";
import { E } from "../src/ast.ts";
import { compile, validateModel } from "../src/engine.ts";
import { convertQuantity, dimensionOf, isUnit, toAttributeUnit } from "../src/units.ts";

describe("convertQuantity", () => {
  it("converts within a dimension, exactly for decimal ratios", () => {
    expect(convertQuantity(2.5, "m", "mm")).toBe(2500);
    expect(convertQuantity(1, "in", "mm")).toBe(25.4);
    expect(convertQuantity(3, "m2", "mm2")).toBe(3_000_000);
    expect(convertQuantity(1500, "W", "kW")).toBe(1.5);
    expect(convertQuantity(0.1, "m", "cm")).toBe(10);
    expect(convertQuantity(1, "lb", "kg")).toBe(0.45359237);
    expect(convertQuantity(2, "h", "min")).toBe(120);
  });

  it("converts ratios of units", () => {
    expect(dimensionOf("kg/m2")).toBe("mass/area");
    expect(convertQuantity(1, "kg/m2", "g/m2")).toBe(1000);
    expect(convertQuantity(1, "kg/m2", "kg/cm2")).toBe(0.0001);
  });

  it("never converts across dimensions, or unknown units", () => {
    expect(convertQuantity(1, "m", "kg")).toBeUndefined();
    expect(convertQuantity(1, "m", "furlong")).toBeUndefined();
    expect(convertQuantity(1, "EUR", "USD")).toBeUndefined();
    expect(convertQuantity(7, "EUR", "EUR")).toBe(7);
    expect(isUnit("EUR/m2")).toBe(true);
    expect(isUnit("kg/m2/s")).toBe(false);
  });

  it("is deterministic", () => {
    const xs = Array.from({ length: 50 }, (_, i) => convertQuantity(i * 0.37, "ft", "mm"));
    expect(Array.from({ length: 50 }, (_, i) => convertQuantity(i * 0.37, "ft", "mm"))).toEqual(xs);
  });
});

describe("units in a model", () => {
  const model = (unit: string) => ({
    schemaVersion: 1 as const,
    id: "rail",
    version: 1,
    label: "Rail",
    attributes: [{ id: "length", type: "quantity" as const, unit, min: 100, max: 6000 }],
    formulas: [{ id: "metres", label: "Metres", expr: E.div(E.ref("length"), 1000), unit: "m" }],
  });

  it("brings a value entered in another unit into the attribute's unit", () => {
    const attr = model("mm").attributes[0]!;
    expect(toAttributeUnit(attr, 2.4, "m")).toBe(2400);
    expect(toAttributeUnit(attr, 2.4, "kg")).toBeUndefined();
    expect(toAttributeUnit({ type: "integer" }, 2.4, "m")).toBeUndefined();
  });

  it("warns about a unit outside the catalogue", () => {
    expect(validateModel(compile(model("mm"))).diagnostics).toEqual([]);
    expect(validateModel(compile(model("spanne"))).diagnostics).toEqual([
      {
        level: "warning",
        code: "unknown_unit",
        message: '"spanne" is not a known unit, so it cannot be converted',
        where: "length",
      },
    ]);
  });
});
