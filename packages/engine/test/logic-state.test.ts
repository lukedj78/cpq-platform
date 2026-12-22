import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  compile,
  evaluate,
  firingExample,
  holdingExample,
  logicStates,
  neverFired,
  type ProductModelInput,
  randomWalk,
  readConditions,
  validateModel,
} from "../src/index.ts";

const ref = (id: string) => ({ k: "ref" as const, id });
const lit = (v: number | boolean) => ({ k: "lit" as const, v });
const model: ProductModelInput = {
  schemaVersion: 1,
  id: "pergola",
  label: "Pergola",
  version: 1,
  modules: [
    { id: "base", label: "Base" },
    { id: "luci", label: "Luci", toggle: "led" },
  ],
  attributes: [
    { id: "larghezza", type: "integer", min: 2000, max: 6000, module: "base" },
    { id: "montante", type: "boolean", module: "base", required: false },
    { id: "led", type: "boolean", module: "base", required: false },
    { id: "strisce", type: "integer", min: 0, max: 4, module: "luci", required: false },
  ],
  rules: [
    {
      id: "r_montante",
      when: { k: "cmp", op: ">", a: ref("larghezza"), b: lit(4500) },
      actions: [{ do: "require", attr: "montante", values: [true] }],
    },
    {
      id: "r_strisce",
      module: "luci",
      when: { k: "cmp", op: ">", a: ref("larghezza"), b: lit(3000) },
      actions: [{ do: "setDefault", attr: "strisce", value: 2 }],
    },
  ],
  constraints: [
    {
      id: "c_led",
      severity: "soft",
      expr: {
        k: "or",
        xs: [
          { k: "not", a: ref("led") },
          { k: "cmp", op: "<=", a: ref("larghezza"), b: lit(5000) },
        ],
      },
      message: "Oltre 5 metri il LED scalda",
    },
  ],
} as ProductModelInput;

const cm = compile(model);
const of = (selections: Parameters<typeof logicStates>[1]) =>
  Object.fromEntries(logicStates(cm, selections).map((s) => [s.id, s.state]));

describe("what each Rule and Constraint does in a configuration (F3.7.12)", () => {
  it("leaves open what depends on a choice still to make", () => {
    expect(of({})).toEqual({ r_montante: "open", r_strisce: "open", c_led: "open" });
  });

  it("tells a Rule that fires from one that does not", () => {
    expect(of({ larghezza: 4800, led: false }).r_montante).toBe("fired");
    expect(of({ larghezza: 4000, led: false }).r_montante).toBe("idle");
  });

  it("tells a Constraint that holds from one that does not", () => {
    expect(of({ larghezza: 4000, led: true }).c_led).toBe("holds");
    expect(of({ larghezza: 5500, led: true }).c_led).toBe("violated");
  });

  it("switches off what a module switched off holds", () => {
    expect(of({ larghezza: 4000, led: false }).r_strisce).toBe("off");
    expect(of({ larghezza: 4000, led: true }).r_strisce).toBe("fired");
  });

  it("agrees with the engine on a whole industry product: a valid configuration violates no hard constraint", () => {
    const url = new URL("../sectors/json/serramenti/finestra.model.json", import.meta.url);
    const read = JSON.parse(readFileSync(url, "utf8"));
    const window = compile(read.model ?? read);
    for (let seed = 1; seed <= 5; seed++) {
      const selections = randomWalk(window, seed).steps.at(-1)?.selections ?? {};
      const { status, warnings } = evaluate(window, selections);
      if (status !== "valid" && status !== "validWithWarnings") continue;
      const violated = logicStates(window, selections).filter((s) => s.state === "violated");
      expect(violated.map((v) => v.id).sort()).toEqual([...new Set(warnings.map((w) => w.id))].sort());
    }
  });
});

describe("Rules nothing sets off (D38)", () => {
  it("lists the Rules no configuration fires", () => {
    expect(neverFired(cm, [])).toEqual(["r_montante", "r_strisce"]);
    expect(neverFired(cm, [{ larghezza: 2500 }, { larghezza: 5000, led: false }])).toEqual(["r_strisce"]);
    expect(neverFired(cm, [{ larghezza: 5000, led: true }])).toEqual([]);
  });

  it("finds a configuration that fires a Rule, its module on, always the same", () => {
    expect(firingExample(cm, "r_montante")).toEqual({ larghezza: 4501 });
    expect(firingExample(cm, "r_strisce")).toEqual({ larghezza: 3001, led: true });
    expect(firingExample(cm, "nessuna")).toBeUndefined();
  });

  it("does so for the reachable Rules of the real packs", () => {
    for (const path of ["serramenti/finestra", "tende-pergole/tenda_pergola"]) {
      const read = JSON.parse(readFileSync(new URL(`../sectors/json/${path}.model.json`, import.meta.url), "utf8"));
      const real = compile(read.model ?? read);
      const unreachable = new Set(
        validateModel(real)
          .diagnostics.filter((d) => d.code === "unreachable_rule")
          .map((d) => d.where),
      );
      const missed = real.model.rules.filter((r) => !unreachable.has(r.id) && !firingExample(real, r.id));
      expect(missed.map((r) => r.id)).toEqual([]);
    }
  });
});

describe("holdingExample", () => {
  it("finds a configuration in which a condition holds, its module on, or says there is none", () => {
    const cm = compile(model);
    const wide = { k: "cmp", op: ">", a: ref("larghezza"), b: lit(4500) } as never;
    const found = holdingExample(cm, wide);
    expect(readConditions(cm, found ?? {}, [wide])).toEqual([true]);
    expect(holdingExample(cm, { k: "and", xs: [wide, { k: "not", a: wide }] } as never)).toBeUndefined();
  });
});

describe("readConditions", () => {
  it("says what each condition is worth, and leaves open what is still to choose or makes no sense", () => {
    const wide = { k: "cmp", op: ">", a: ref("larghezza"), b: lit(4500) };
    const parts = [wide, { k: "not", a: wide }, ref("led"), ref("nobody"), { k: "and", xs: [wide, ref("led")] }];
    const cm = compile(model);
    expect(readConditions(cm, { larghezza: 5000 }, parts)).toEqual([true, false, undefined, undefined, undefined]);
    expect(readConditions(cm, { larghezza: 3000 }, parts)).toEqual([false, true, undefined, undefined, false]);
  });
});
