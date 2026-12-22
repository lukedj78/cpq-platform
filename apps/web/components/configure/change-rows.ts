import type { ChoiceChange } from "@cpq-platform/engine";

/**
 * What a choice changes, in the words the person reads: the choice first, then each thing that reads differently
 * after it. A change with the same words on both sides ("Assente", then "Assente") is no change to them; a choice
 * that is no longer asked is `gone`, and one that was empty and goes away isn't said at all.
 */
export function changeRows(
  changes: ChoiceChange[],
  {
    asked,
    text,
    gone,
  }: { asked: (id: string) => boolean; text: (c: ChoiceChange, side: "from" | "to") => string; gone: string },
): { id: string; from: string; to: string }[] {
  return changes.flatMap((c, i) => {
    const from = text(c, "from");
    const left = i > 0 && !asked(c.attr);
    if (left && (c.from === undefined || c.from === false || (Array.isArray(c.from) && c.from.length === 0))) return [];
    const to = left ? gone : text(c, "to");
    return i > 0 && from === to ? [] : [{ id: c.attr, from, to }];
  });
}
