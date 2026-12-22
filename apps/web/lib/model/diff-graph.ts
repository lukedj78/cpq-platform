/**
 * Two versions of a model on one map (wireframe D40; roadmap F3.7.10): what both have, what came in and what went,
 * each in the place the map gives it. The engine says what changed (`diffVersions`); this only draws it.
 */
import type { DraftDocument, VersionChange } from "@cpq-platform/engine";
import { acrossGraph } from "./across";
import {
  type ElementKind,
  type ElementRef,
  edgesOf,
  type GraphEdge,
  keyOf,
  LOOSE,
  type ModelGraph,
  modelGraph,
  type NodeKind,
} from "./graph";

type Model = DraftDocument["model"];
export type Change = VersionChange["change"];

export interface DiffGraph extends ModelGraph {
  /** Both versions' elements, an element of both as it is after: what the nodes are written from. */
  model: Model;
  /** The changes of the elements on the map, by element key. */
  changes: Map<string, VersionChange>;
  /** What became of each link; a link of both versions is absent. */
  links: Map<string, "added" | "removed">;
}

const ON_MAP = new Set<string>(["module", "attribute", "formula", "rule", "constraint"]);

/** What changed outside the map: the prices, the drawing. */
export const offMap = (changes: VersionChange[]) => changes.filter((c) => !ON_MAP.has(c.kind));

/** After's elements in their order, then the ones only before had. */
function both<T extends { id: string }>(before: readonly T[], after: readonly T[]): T[] {
  const ids = new Set(after.map((x) => x.id));
  return [...after, ...before.filter((x) => !ids.has(x.id))];
}

export function diffGraph(
  before: Model | null,
  after: Model,
  list: VersionChange[],
  /** Only what changed, with what a changed Rule, Constraint or formula reads and changes around it. */
  changesOnly = false,
): DiffGraph {
  const model: Model = before
    ? {
        ...after,
        modules: both(before.modules, after.modules),
        attributes: both(before.attributes, after.attributes),
        formulas: both(before.formulas, after.formulas),
        rules: both(before.rules, after.rules),
        constraints: both(before.constraints, after.constraints),
      }
    : after;
  const changes = new Map(
    list.filter((c) => ON_MAP.has(c.kind)).map((c) => [keyOf({ kind: c.kind as ElementKind, id: c.id }), c]),
  );
  const was = new Map((before ? edgesOf(before) : []).map((e) => [e.id, e]));
  const is = new Map(edgesOf(after).map((e) => [e.id, e]));
  const links: DiffGraph["links"] = new Map();
  for (const id of is.keys()) if (!was.has(id)) links.set(id, "added");
  for (const id of was.keys()) if (!is.has(id)) links.set(id, "removed");
  const edges = [...is.values(), ...[...was.values()].filter((e) => !is.has(e.id))];
  // A changed formula has a row that says how; the other kinds always have theirs.
  const rows = (kind: NodeKind, id: string) => (kind === "formula" && changes.has(keyOf({ kind, id })) ? 1 : undefined);

  if (!changesOnly) return { ...modelGraph(model, edges, rows), model, changes, links };

  const near = new Set(changes.keys());
  for (const e of edges)
    for (const [self, other] of [
      [e.source, e.target],
      [e.target, e.source],
    ] as const)
      if (self.kind !== "attribute" && changes.has(keyOf(self))) near.add(keyOf(other));
  const keep = <T extends { id: string }>(kind: ElementKind, all: T[]) =>
    all.filter((x) => near.has(keyOf({ kind, id: x.id })));
  const attributes = keep("attribute", model.attributes);
  const shown: Model = {
    ...model,
    modules: model.modules.filter((m) => near.has(`module:${m.id}`) || attributes.some((a) => a.module === m.id)),
    attributes,
    formulas: keep("formula", model.formulas),
    rules: keep("rule", model.rules),
    constraints: keep("constraint", model.constraints),
  };
  const inside = (ref: ElementRef) => near.has(keyOf(ref));
  const drawn: GraphEdge[] = edges.filter((e) => inside(e.source) && inside(e.target));
  return { ...acrossGraph(shown, drawn, rows), model, changes, links };
}

/** What became of a node: its own change, or «modified» for a module whose attributes changed. */
export function changeOfNode(graph: DiffGraph, node: ModelGraph["nodes"][number]): Change | undefined {
  const own = graph.changes.get(keyOf(node))?.change;
  if (own) return own;
  const inside = node.attributes.map((a) => graph.changes.get(`attribute:${a.id}`)?.change);
  if (!inside.some(Boolean)) return undefined;
  // The group without a module is no element: it is new, or gone, with all it holds.
  const [first] = inside;
  return node.id === LOOSE && first && inside.every((c) => c === first) ? first : "modified";
}

/** The words that differ between two sentences, without the ones they share at the ends: «4.500» and «4.200». */
export function difference(before: string, after: string): [string, string] {
  const a = before.split(" ");
  const b = after.split(" ");
  let start = 0;
  while (start < a.length - 1 && start < b.length - 1 && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - 1 - start && end < b.length - 1 - start && a.at(-1 - end) === b.at(-1 - end)) end++;
  return [a.slice(start, a.length - end).join(" "), b.slice(start, b.length - end).join(" ")];
}
