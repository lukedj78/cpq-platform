import type { DraftDocument } from "@cpq-platform/engine";
import { type ElementKind, edgesOf, keyOf } from "./graph";

type Model = DraftDocument["model"];

/**
 * F3.7.11: what eve's waiting change does to the map, element by element: the elements it adds or alters (by key,
 * as `keyOf` names them) and the links it adds (by edge id). What it removes stays drawn as it is until answered.
 */
export function proposedKeys(before: Model, after: Model): { nodes: Set<string>; edges: Set<string> } {
  const nodes = new Set<string>();
  const lists: [ElementKind, readonly { id: string }[], readonly { id: string }[]][] = [
    ["module", before.modules, after.modules],
    ["attribute", before.attributes, after.attributes],
    ["formula", before.formulas, after.formulas],
    ["rule", before.rules, after.rules],
    ["constraint", before.constraints, after.constraints],
  ];
  for (const [kind, was, is] of lists) {
    const old = new Map(was.map((x) => [x.id, JSON.stringify(x)]));
    for (const x of is) if (old.get(x.id) !== JSON.stringify(x)) nodes.add(keyOf({ kind, id: x.id }));
  }
  const had = new Set(edgesOf(before).map((e) => e.id));
  const edges = new Set(
    edgesOf(after)
      .map((e) => e.id)
      .filter((id) => !had.has(id)),
  );
  return { nodes, edges };
}
