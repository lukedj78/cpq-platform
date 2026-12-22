import {
  type AttributeState,
  availableValues,
  type CompiledModel,
  type DomainMap,
  type Selections,
} from "@cpq-platform/engine";

type Range = NonNullable<AttributeState["range"]>;

/**
 * How far a measure can go without costing the person a choice, their own or a proposed one. The engine's range holds
 * only against what was chosen: under 800 mm a window proposed with two sashes is left with no type at all, and one
 * with a low threshold contradicts itself, which takes every proposal away (Luca, 2026-12-22). So the ends of the
 * range are tried on the engine; one that would leave a choice empty moves in to where that choice still holds, with
 * the engine's own reason. A proposal that only gives way to another (a safety glass past 3,5 m²) is no loss.
 */
export function keptRange(
  cm: CompiledModel,
  selections: Selections,
  now: DomainMap,
  id: string,
  range: Range | undefined,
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
      return s?.active === true && !s.hidden && s.value === undefined;
    });
  };
  const own = now.attributes.find((a) => a.id === id)?.value;
  const out = { ...range };
  for (const end of ["min", "max"] as const) {
    if (!Number.isFinite(range[end]) || range[end] === own) continue;
    const empty = lost(range[end]);
    if (empty.length === 0) continue;
    // Each choice held on its own: the loosest end that leaves nothing empty.
    const ends = empty
      .filter((a) => selections[a.id] === undefined)
      .flatMap((a) => {
        const held = availableValues(cm, { ...others, [a.id]: a.value });
        const r = held.consistent ? held.attributes.find((x) => x.id === id)?.range : undefined;
        return r && (end === "min" ? r.min > range.min : r.max < range.max) ? [r] : [];
      })
      .sort((a, b) => (end === "min" ? a.min - b.min : b.max - a.max));
    const best = ends.find((r) => lost(r[end]).length === 0);
    if (!best) continue;
    out[end] = best[end];
    if (end === "min") out.minBecause = best.minBecause;
    else out.maxBecause = best.maxBecause;
  }
  return out;
}
