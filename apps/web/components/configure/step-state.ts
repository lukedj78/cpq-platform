import type { AttributeState, DraftDocument, Evaluation, SelectionValue } from "@cpq-platform/engine";
import { useCallback, useState } from "react";

type Attr = DraftDocument["model"]["attributes"][number];

/**
 * The steps gone past, the ones jumped over included: what a step proposes counts as the person's once they have moved
 * on from it. A saved configuration (`all`) has been through them all.
 */
export function useVisited(all: boolean) {
  const [past, setPast] = useState<ReadonlySet<string>>(new Set());
  const visited = useCallback((id: string) => all || past.has(id), [all, past]);
  return {
    visited,
    /** On the way to step `to` of `order`, from `from`. */
    pass: (order: string[], from: number, to: number) =>
      setPast((x) => new Set([...x, ...order.filter((_, i) => i === from || i < to)])),
  };
}

/**
 * Where a step stands (board G27), read off the engine's own evaluation: the value of each choice, and which ones the
 * configuration still misses. "done": nothing is missing, and the choices were made or, on a step already visited,
 * left as proposed. "incomplete": visited, and something is missing. "open": still to come.
 */
export function stepState({
  asked,
  visited,
  evaluation,
  chosen,
}: {
  /** The step's attributes that are asked. */
  asked: Attr[];
  visited: boolean;
  evaluation: Evaluation;
  /** Whether the person chose it, or what they chose leaves no other value. */
  chosen: (id: string) => boolean;
}): { state: "done" | "incomplete" | "open"; missing: Attr[] } {
  const missing = asked.filter((a) => evaluation.missing.includes(a.id));
  if (missing.length) return { state: visited ? "incomplete" : "open", missing };
  const choices = asked.filter((a) => a.type !== "boolean");
  const made = choices.length > 0 && choices.every((a) => chosen(a.id));
  return { state: made || (visited && evaluation.status !== "invalid") ? "done" : "open", missing };
}

/** Whether a choice is part of a contradiction the engine found: its step has something to put right. */
export const clashes = (evaluation: Evaluation, id: string) => evaluation.violations.some((v) => id in v.values);

/** A whole number without a unit, from one or less: how many pieces, not a measure. */
const isCount = (a: Attr) => a.type === "integer" && (a.min ?? 0) <= 1;

/**
 * What a step holds, in a few words: its measures side by side (1.200 × 1.000 mm), then its choices by name and its
 * counts with theirs (Quantità 1). A step with none of those says what is switched on in it (Zanzariera).
 */
export function stepWords(
  attrs: { def: Attr; value: SelectionValue | undefined }[],
  number: (n: number) => string,
): string {
  const sizes: string[] = [];
  const words: string[] = [];
  let unit = "";
  for (const { def, value } of attrs) {
    if (typeof value === "number") {
      if (isCount(def)) words.push(`${def.label ?? def.id} ${number(value)}`);
      else sizes.push(number(value));
      if (def.type === "quantity") unit = def.unit;
    } else if (def.type === "enum" && value !== undefined)
      words.push(def.options.find((o) => o.id === value)?.label ?? String(value));
    else if (def.type === "multiEnum" && Array.isArray(value))
      words.push(...value.map((x) => def.options.find((o) => o.id === x)?.label ?? x));
  }
  const held = [sizes.length ? `${sizes.join(" × ")} ${unit}`.trim() : "", ...words].filter(Boolean);
  const on = attrs.filter((a) => a.value === true).map((a) => a.def.label ?? a.def.id);
  return (held.length ? held : on).join(", ");
}

/** The value a step shows: what was chosen or forced, and on a step already seen what the model proposes too. */
export const shownValue = (state: AttributeState | undefined, selected: SelectionValue | undefined, seen: boolean) =>
  selected ?? (seen || state?.source === "forced" ? state?.value : undefined);

/**
 * The way on: closed at the first step that isn't settled, for the button and for the steps after it; the way back
 * always open. `missing` is what still holds it at the step being looked at, for the page to say.
 */
export function wayOn(steps: { id: string; missing: Attr[]; wrong?: boolean }[], index: number) {
  const holds = steps.findIndex((s) => s.wrong || s.missing.length > 0);
  return {
    stuck: holds !== -1 && holds <= index,
    closed: holds === -1 ? [] : steps.filter((_, i) => i > holds && i !== index).map((s) => s.id),
    missing: steps.slice(0, index + 1).flatMap((s) => s.missing),
  };
}
