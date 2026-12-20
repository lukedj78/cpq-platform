/**
 * Dimensional and resource constraints (roadmap F1.4.5), the shapes R1 needs together:
 * - dimensional: measures bound each other through formulas (area, perimeter) and a table limit;
 * - resources: optional modules and quantities consume a capacity that the chosen part provides.
 * The engine knows numbers, tables and modules, never the industry: a "motor" here is any supply.
 */
import { describe, expect, it } from "vitest";
import { E } from "../src/ast.ts";
import { availableValues, compile, evaluate, validateModel } from "../src/engine.ts";
import type { ProductModelInput, Selections } from "../src/schema.ts";
import { allowed, attr, roundTrip } from "./helpers.ts";

const model: ProductModelInput = {
  schemaVersion: 1,
  id: "shade",
  version: 1,
  label: "Shade",
  modules: [
    { id: "lighting", label: "Lighting", toggle: "has_lighting" },
    { id: "heating", label: "Heating", toggle: "has_heating" },
  ],
  attributes: [
    { id: "width", type: "quantity", unit: "mm", min: 1000, max: 7000, integer: true },
    { id: "projection", type: "quantity", unit: "mm", min: 1000, max: 4000, integer: true },
    { id: "motor", type: "enum", options: [{ id: "m300" }, { id: "m900" }] },
    { id: "has_lighting", type: "boolean" },
    { id: "has_heating", type: "boolean" },
    { id: "lamps", type: "integer", min: 1, max: 10, module: "lighting" },
    { id: "heaters", type: "integer", min: 1, max: 3, module: "heating" },
  ],
  tables: [
    {
      id: "motor",
      keys: [{ id: "motor", match: "exact" }],
      columns: [
        { id: "max_area", unit: "m2" },
        { id: "watts", unit: "W" },
      ],
      rows: [
        { keys: ["m300"], values: [12, 300] },
        { keys: ["m900"], values: [28, 900] },
      ],
    },
  ],
  formulas: [
    { id: "area", label: "Area", expr: E.div(E.mul("width", "projection"), 1_000_000), unit: "m2" },
    {
      id: "load",
      label: "Load",
      expr: E.add(
        E.if(E.ref("has_lighting"), E.mul("lamps", 25), 0),
        E.if(E.ref("has_heating"), E.mul("heaters", 250), 0),
      ),
      unit: "W",
    },
  ],
  constraints: [
    {
      id: "motor_carries_area",
      severity: "hard",
      expr: E.cmp("<=", "area", E.lookup("motor", "max_area", "motor")),
      message: "the motor cannot move this area",
    },
    {
      id: "motor_powers_load",
      severity: "hard",
      expr: E.cmp("<=", "load", E.lookup("motor", "watts", "motor")),
      message: "the motor cannot power the accessories",
    },
    {
      id: "proportions",
      severity: "soft",
      expr: E.cmp("<=", "projection", E.div("width", 1)),
      message: "projection longer than width",
    },
  ],
};

const cm = () => compile(roundTrip(model));
const dm = (s: Selections) => availableValues(cm(), s);

describe("dimensional and resource constraints", () => {
  it("passes static analysis", () => {
    expect(validateModel(cm()).diagnostics.filter((d) => d.level === "error")).toEqual([]);
  });

  it("a large shade rules out the small motor, and says why", () => {
    const d = dm({ width: 6000, projection: 3000 });
    expect(allowed(d, "motor")).toEqual(["m900"]);
    expect(attr(d, "motor").options?.find((o) => o.id === "m300")?.because).toMatchObject({
      id: "motor_carries_area",
    });
  });

  it("the small motor bounds the measures through the table", () => {
    const d = dm({ motor: "m300", width: 6000 });
    expect(attr(d, "projection").range?.max).toBe(2000);
  });

  it("modules consume power: heating on the small motor leaves no heater", () => {
    const d = dm({ motor: "m300", has_heating: true, has_lighting: true, lamps: 4 });
    // 4 lamps = 100 W, so 200 W are left: not one 250 W heater.
    expect(d.consistent).toBe(false);
    const ev = evaluate(cm(), { motor: "m300", has_heating: true, has_lighting: true, lamps: 4 });
    expect(ev.status).toBe("invalid");
  });

  it("the remaining power bounds the quantity of the other consumer", () => {
    const d = dm({ motor: "m900", has_heating: true, heaters: 3, has_lighting: true });
    // 900 W − 750 W = 150 W: six 25 W lamps at most.
    expect(attr(d, "lamps").range?.max).toBe(6);
  });

  it("a module switched off consumes nothing", () => {
    const d = dm({ motor: "m300", has_heating: false, has_lighting: true });
    expect(attr(d, "lamps").range?.max).toBe(10);
  });

  it("a soft limit only warns", () => {
    const ev = evaluate(cm(), {
      width: 2000,
      projection: 3000,
      motor: "m900",
      has_lighting: false,
      has_heating: false,
    });
    expect(ev.status).toBe("validWithWarnings");
  });
});
