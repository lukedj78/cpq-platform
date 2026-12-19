/**
 * Property-based tests (master prompt §10): determinism, monotonicity of propagation,
 * soundness (never prune a value of a valid configuration), and dead-end rate.
 */
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pergolaModel } from "../sectors/pergola.ts";
import { windowModel } from "../sectors/window.ts";
import type { CompiledModel } from "../src/compile.ts";
import type { AV } from "../src/domain.ts";
import { singletonValue } from "../src/domain.ts";
import { availableValues, compile, evaluate, resolve } from "../src/engine.ts";
import type { Selections } from "../src/schema.ts";
import { pergolaCm, roundTrip, windowCm } from "./helpers.ts";
import { mulberry32, randomWalk } from "./walk.ts";

const models: [string, () => CompiledModel, unknown][] = [
  ["finestra", windowCm, windowModel],
  ["tenda_pergola", pergolaCm, pergolaModel],
];

/** Arbitrary partial selections, values drawn from each attribute's declared domain. */
function selectionsArb(cm: CompiledModel): fc.Arbitrary<Selections> {
  const fields: Record<string, fc.Arbitrary<unknown>> = {};
  for (const a of cm.attrs) {
    const d = a.def;
    switch (d.type) {
      case "boolean":
        fields[d.id] = fc.boolean();
        break;
      case "integer":
        fields[d.id] = fc.integer({ min: d.min, max: d.max });
        break;
      case "enum":
        fields[d.id] = fc.constantFrom(...d.options.map((o) => o.id));
        break;
      case "multiEnum":
        fields[d.id] = fc.subarray(d.options.map((o) => o.id));
        break;
      default:
        break; // strings/decimals are not in the two models' constraints
    }
  }
  return fc.record(fields, { requiredKeys: [] }) as fc.Arbitrary<Selections>;
}

function shuffled<T>(xs: T[], seed: number): T[] {
  const r = mulberry32(seed);
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const subset = (inner: AV, outer: AV): boolean => {
  if (inner.t === "e" && outer.t === "e") return (inner.m & ~outer.m) === 0n;
  if (inner.t === "b" && outer.t === "b") return (!inner.T || outer.T) && (!inner.F || outer.F);
  if (inner.t === "n" && outer.t === "n") return inner.lo >= outer.lo && inner.hi <= outer.hi;
  if (inner.t === "m" && outer.t === "m") return (inner.may & ~outer.may) === 0n && (outer.must & ~inner.must) === 0n;
  return true;
};

describe.each(models)("%s properties", (_name, make, raw) => {
  const cm = make();

  it("determinism: same input, same output; declaration order of rules/constraints/formulas is irrelevant", async () => {
    await fc.assert(
      fc.property(selectionsArb(cm), fc.integer(), (sel, seed) => {
        const m = roundTrip(raw) as { constraints: unknown[]; rules: unknown[]; formulas: unknown[] };
        const permuted = compile({
          ...m,
          constraints: shuffled(m.constraints, seed),
          rules: shuffled(m.rules, seed + 1),
          formulas: shuffled(m.formulas, seed + 2),
        });
        const a = JSON.stringify(availableValues(cm, sel));
        expect(JSON.stringify(availableValues(cm, sel))).toBe(a);
        expect(JSON.stringify(availableValues(permuted, sel))).toBe(a);
        expect(JSON.stringify(evaluate(permuted, sel))).toBe(JSON.stringify(evaluate(cm, sel)));
      }),
      { numRuns: 150 },
    );
  });

  it("monotonicity: adding a selection never widens a domain (propagation without defaults)", async () => {
    await fc.assert(
      fc.property(selectionsArb(cm), selectionsArb(cm), (s1, extra) => {
        const r1 = resolve(cm, s1, { skipDefaults: true });
        const r2 = resolve(cm, { ...extra, ...s1 }, { skipDefaults: true });
        if (!r1.propagation.ok || !r2.propagation.ok) return;
        for (let i = 0; i < cm.attrs.length; i++) {
          if (r1.ignored.includes(cm.attrs[i]!.def.id) || r2.ignored.includes(cm.attrs[i]!.def.id)) continue;
          expect(subset(r2.env[i]!, r1.env[i]!)).toBe(true);
        }
      }),
      { numRuns: 300 },
    );
  });

  it("soundness: values of a valid complete configuration are never pruned by any subset of it", async () => {
    let checked = 0;
    await fc.assert(
      fc.property(fc.integer(), fc.integer(), (seed, subSeed) => {
        const walk = randomWalk(cm, seed);
        if (walk.deadEnd) return;
        const full = walk.steps.at(-1)!.selections;
        const fullRes = resolve(cm, full, { skipDefaults: true });
        // Complete every attribute concretely: user picks + forced values.
        const concrete: Selections = {};
        for (const a of cm.attrs) {
          const v = singletonValue(fullRes.env[a.i]!);
          if (v !== undefined && fullRes.active[a.i] !== false) concrete[a.def.id] = v;
        }
        if (!resolve(cm, concrete, { skipDefaults: true }).ok) return;
        checked++;
        const r = mulberry32(subSeed);
        const sub: Selections = {};
        for (const [k, v] of Object.entries(concrete)) if (r() < 0.5) sub[k] = v;
        const res = resolve(cm, sub, { skipDefaults: true });
        expect(res.propagation.ok).toBe(true);
        for (const [k, v] of Object.entries(concrete)) {
          const i = cm.attrIndex.get(k)!;
          const a = cm.attrs[i]!;
          const point = (a as { initial: AV }).initial;
          void point;
          const d = res.env[i]!;
          const ok =
            d.t === "e"
              ? (d.m & (1n << BigInt(d.opts.indexOf(v as string)))) !== 0n
              : d.t === "b"
                ? v
                  ? d.T
                  : d.F
                : d.t === "n"
                  ? (v as number) >= d.lo && (v as number) <= d.hi
                  : true;
          expect(ok, `${k}=${String(v)} pruned under ${JSON.stringify(sub)}`).toBe(true);
        }
      }),
      { numRuns: 200 },
    );
    expect(checked).toBeGreaterThan(50);
  });

  it("no dead ends: picking only allowed values never reaches an inconsistent state (300 walks)", () => {
    const deadEnds: Selections[] = [];
    for (let seed = 1; seed <= 300; seed++) {
      const w = randomWalk(cm, seed);
      if (w.deadEnd) deadEnds.push(w.deadEnd);
    }
    expect(deadEnds.slice(0, 3)).toEqual([]);
  });
});
