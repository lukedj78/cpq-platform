import type { DraftDocument, SelectionValue } from "@cpq-platform/engine";

type Attr = DraftDocument["model"]["attributes"][number];

/**
 * A choice as it is asked (F3.10.12), given the options the choices before it leave open (`offeredOptions`): with only
 * those options, or null when there is nothing to ask. One option left is not a question, the engine has already given
 * it; a switch that can only be off says nothing. A switch a rule holds on stays, with its rule. The value in place is
 * always kept, so what is chosen is never out of sight.
 */
export function asked(def: Attr, offered: (string | boolean)[] | undefined, value: SelectionValue | undefined) {
  if (def.type === "boolean") return offered && !offered.includes(true) && value !== true ? null : def;
  if (def.type !== "enum" && def.type !== "multiEnum") return def;
  const kept = [value].flat();
  const options = def.options.filter((o) => !offered || offered.includes(o.id) || kept.includes(o.id));
  if (options.length === 0 || (def.type === "enum" && options.length === 1)) return null;
  return { ...def, options };
}
