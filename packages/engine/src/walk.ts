/**
 * Random configuration walks: a simulated user who, step by step, picks an open attribute
 * and one of the values the engine still allows. Used by property tests and the benchmark.
 */
import type { CompiledModel } from "./compile.ts";
import { availableValues, evaluate } from "./engine.ts";
import type { Selections, SelectionValue } from "./schema.ts";

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface WalkStep {
  selections: Selections;
  consistent: boolean;
}

/** Walk until every visible active attribute is decided, or a dead end, or maxSteps. */
export function randomWalk(
  cm: CompiledModel,
  seed: number,
  maxSteps = 100,
  opts: { lookahead?: boolean } = {},
): { steps: WalkStep[]; deadEnd?: Selections } {
  const rnd = mulberry32(seed);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)]!;
  const selections: Selections = {};
  const steps: WalkStep[] = [];
  for (let s = 0; s < maxSteps; s++) {
    const dm = availableValues(cm, selections, opts);
    steps.push({ selections: { ...selections }, consistent: dm.consistent });
    if (!dm.consistent) return { steps, deadEnd: { ...selections } };
    const open = dm.attributes.filter(
      (a) => a.active !== false && !a.hidden && a.source !== "user" && a.source !== "forced" && a.type !== "string",
    );
    if (open.length === 0) break;
    const a = pick(open);
    let v: SelectionValue;
    if (a.options && a.type === "multiEnum") {
      // Non-empty subset: "at least one side" is a cardinality rule the per-option view cannot
      // show (see REPORT.md, multiEnum cardinality).
      const ok = a.options.filter((o) => o.allowed).map((o) => o.id as string);
      v = ok.filter(() => rnd() < 0.5);
      if (v.length === 0 && ok.length > 0) v = [pick(ok)];
    } else if (a.options) {
      const ok = a.options.filter((o) => o.allowed).map((o) => o.id);
      v = pick(ok);
    } else {
      const { min, max } = a.range!;
      const def = cm.attrs[cm.attrIndex.get(a.id)!]!.def;
      v =
        def.type === "integer" || (def.type === "quantity" && def.integer)
          ? min + Math.floor(rnd() * (max - min + 1))
          : min + rnd() * (max - min);
    }
    selections[a.id] = v;
  }
  return { steps };
}

/**
 * Selections of a complete configuration, from a seed. A walk cannot invent a free text, so one that ends on a
 * required text (a RAL code) is incomplete: the next walk is tried. A model no walk completes gives its last walk.
 */
export function randomSelections(cm: CompiledModel, seed: number, tries = 20): Selections {
  let selections: Selections = {};
  for (let i = 0; i < tries; i++) {
    // A dead end is not a configuration: the last step the engine still accepted is.
    selections =
      randomWalk(cm, seed + i)
        .steps.filter((s) => s.consistent)
        .at(-1)?.selections ?? {};
    const { status } = evaluate(cm, selections);
    if (status === "valid" || status === "validWithWarnings") break;
  }
  return selections;
}
