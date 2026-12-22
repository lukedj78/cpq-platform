import {
  type AttributeState,
  availableValues,
  type CompiledModel,
  type DomainMap,
  type Selections,
  type SelectionValue,
} from "@cpq-platform/engine";

const same = (a: SelectionValue | undefined, b: SelectionValue | undefined) => JSON.stringify(a) === JSON.stringify(b);

type Range = NonNullable<AttributeState["range"]>;

/**
 * How far a measure can go without costing the person a choice, their own or a proposed one. The engine's range holds
 * only against what was chosen: under 800 mm a window proposed with two sashes is left with no type at all, or turns
 * into a single sash, and one with a low threshold contradicts itself, which takes every proposal away (Luca,
 * 2026-12-22). So the ends of the range are tried on the engine; one that costs a choice moves in to where that choice
 * still holds, with the engine's own reason.
 *
 * What a step already gone past proposed counts as chosen (`settled`, as in step-state.ts): it isn't swapped for the
 * only value left (two sashes for one). A proposal may still give way to another one the model makes for that measure
 * (a safety glass past 3,5 m²).
 */
export function keptRange(
  cm: CompiledModel,
  selections: Selections,
  now: DomainMap,
  id: string,
  range: Range | undefined,
  settled: (id: string) => boolean = () => false,
): Range | undefined {
  // Already contradictory (an old configuration): nothing to keep, and the measure may be the way out.
  if (!range || !now.consistent) return range;
  const { [id]: _own, ...others } = selections;
  const kept = now.attributes.flatMap((a) =>
    a.id !== id && a.active === true && !a.hidden && a.value !== undefined ? [{ id: a.id, value: a.value }] : [],
  );
  const at = (n: number) => availableValues(cm, { ...others, [id]: n });
  const lost = (n: number) => {
    const then = at(n);
    if (!then.consistent) return kept;
    const states = new Map(then.attributes.map((a) => [a.id, a]));
    return kept.filter((a) => {
      const s = states.get(a.id);
      if (s?.active !== true || s.hidden) return false;
      return s.value === undefined || (settled(a.id) && s.source !== "default" && !same(s.value, a.value));
    });
  };
  const own = now.attributes.find((a) => a.id === id)?.value;
  const out = { ...range };
  for (const end of ["min", "max"] as const) {
    if (!Number.isFinite(range[end]) || range[end] === own) continue;
    // Each choice this end costs, held on its own: how far the measure goes with it. One it doesn't limit (a proposal
    // that only followed the measure) is none of its doing.
    const ends = lost(range[end])
      .filter((a) => selections[a.id] === undefined)
      .flatMap((a) => {
        const held = availableValues(cm, { ...others, [a.id]: a.value });
        const r = held.consistent ? held.attributes.find((x) => x.id === id)?.range : undefined;
        return r && (end === "min" ? r.min > range.min : r.max < range.max) ? [{ id: a.id, range: r }] : [];
      })
      .sort((a, b) => (end === "min" ? a.range.min - b.range.min : b.range.max - a.range.max));
    // The loosest one that costs none of them.
    const best = ends.find((e) => {
      const gone = lost(e.range[end]);
      return !ends.some((x) => gone.some((g) => g.id === x.id));
    })?.range;
    if (!best) continue;
    out[end] = best[end];
    if (end === "min") out.minBecause = best.minBecause;
    else out.maxBecause = best.maxBecause;
  }
  return out;
}
