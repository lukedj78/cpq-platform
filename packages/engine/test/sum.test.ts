/**
 * Cardinality and resources over a multiEnum (roadmap F1.4.4, F1.1.6, F1.4.5): `count` is how
 * many options are chosen, `sum` adds a weight per chosen option (load, power, space).
 */
import { describe, expect, it } from "vitest";
import { E } from "../src/ast.ts";
import { availableValues, compile, evaluate, resolve } from "../src/engine.ts";
import type { ProductModelInput, Selections } from "../src/schema.ts";
import { allowed, attr, roundTrip } from "./helpers.ts";

const watts = { light: 40, heater: 1500, speaker: 20, sensor: 5 };
const model: ProductModelInput = {
  schemaVersion: 1,
  id: "frame",
  version: 1,
  label: "Frame",
  attributes: [
    {
      id: "extras",
      type: "multiEnum",
      options: [{ id: "light" }, { id: "heater" }, { id: "speaker" }, { id: "sensor" }],
    },
    { id: "supply", type: "enum", options: [{ id: "basic" }, { id: "strong" }] },
    { id: "slots", type: "integer", min: 0, max: 4 },
  ],
  tables: [
    {
      id: "supply_power",
      keys: [{ id: "supply", match: "exact" }],
      columns: [{ id: "watts" }],
      rows: [
        { keys: ["basic"], values: [100] },
        { keys: ["strong"], values: [2000] },
      ],
    },
  ],
  formulas: [{ id: "load", expr: E.sum("extras", watts), unit: "W" }],
  constraints: [
    {
      id: "max_three_extras",
      severity: "hard",
      expr: E.cmp("<=", E.count("extras"), 3),
      message: "at most three extras",
    },
    {
      id: "extras_fit_slots",
      severity: "hard",
      expr: E.cmp("<=", E.count("extras"), "slots"),
      message: "one slot per extra",
    },
    {
      id: "supply_carries_load",
      severity: "hard",
      expr: E.cmp("<=", "load", E.lookup("supply_power", "watts", "supply")),
      message: "the supply cannot carry the extras",
    },
  ],
};
const cm = () => compile(roundTrip(model));

describe("count and sum over a multiEnum", () => {
  it("evaluates the chosen options", () => {
    const ev = evaluate(cm(), { extras: ["light", "speaker"], supply: "basic", slots: 2 });
    expect(ev.status).toBe("valid");
    expect(ev.formulas.load).toBe(60);
    expect(evaluate(cm(), {}).formulas.load).toEqual({ min: 0, max: 1565 });
  });

  it("cardinality: a fourth extra is refused with the constraint's message", () => {
    const ev = evaluate(cm(), { extras: ["light", "speaker", "sensor", "heater"], supply: "strong", slots: 4 });
    expect(ev.status).toBe("invalid");
    expect(ev.violations.map((v) => v.id)).toContain("max_three_extras");
  });

  it("cardinality narrows the other side: two extras need at least two slots", () => {
    expect(attr(availableValues(cm(), { extras: ["light", "sensor"] }), "slots").range).toMatchObject({ min: 2 });
  });

  it("resources: the heater needs the strong supply, and the basic supply rules the heater out", () => {
    expect(allowed(availableValues(cm(), { extras: ["heater"] }), "supply")).toEqual(["strong"]);
    expect(allowed(availableValues(cm(), { supply: "basic" }), "extras")).toEqual(["light", "speaker", "sensor"]);
  });

  it("zero slots leave no extra", () => {
    expect(allowed(availableValues(cm(), { slots: 0 }), "extras")).toEqual([]);
  });

  it("a weight for an option that does not exist is a compile error", () => {
    const bad = roundTrip(model);
    bad.formulas = [{ id: "load", expr: E.sum("extras", { fridge: 100 }) }];
    expect(compile(bad).diagnostics.map((d) => d.message)).toContain('"fridge" is not an option of extras');
  });

  it("never prunes a value that has a valid completion (brute force)", () => {
    const c = cm();
    const opts = ["light", "heater", "speaker", "sensor"];
    const sets = Array.from({ length: 16 }, (_, m) => opts.filter((_, k) => m & (1 << k)));
    const all: Selections[] = [];
    for (const extras of sets)
      for (const supply of ["basic", "strong"])
        for (let slots = 0; slots <= 4; slots++) all.push({ extras, supply, slots });
    const valid = all.filter((s) => evaluate(c, s).status === "valid");
    for (const p of [{}, { supply: "basic" }, { slots: 1 }, { supply: "basic", slots: 2 }] as Selections[]) {
      const res = resolve(c, p, { skipDefaults: true });
      const d = res.env[c.attrIndex.get("extras")!]!;
      if (d.t !== "m") throw new Error("set");
      for (const s of valid.filter((v) => Object.entries(p).every(([k, x]) => v[k] === x)))
        for (const o of s.extras as string[]) expect((d.may >> BigInt(opts.indexOf(o))) & 1n).toBe(1n);
    }
  });
});
