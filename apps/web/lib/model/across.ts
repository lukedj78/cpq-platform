/**
 * A few elements read from left to right, as a sentence: what a Rule reads, the Rule, what it changes; a Constraint
 * between the attributes it ties. For the parts of a model («Solo collegati», «Solo modifiche»): an attribute that is
 * both read and changed stands on both sides. A projection for reading, like `modelGraph`.
 */
import { type DraftDocument, type Expr, refsOf } from "@cpq-platform/engine";
import {
  type Attribute,
  type ElementRef,
  type GraphEdge,
  type GraphNode,
  keyOf,
  LOOSE,
  type ModelGraph,
  modelGraph,
  NODE,
  type NodeKind,
  nodeOf,
} from "./graph";
import { CROWDED, placeColumn, type Route } from "./lanes";

type Model = DraftDocument["model"];
type Side = "left" | "right";

/** The attributes a Constraint limits once its «when» holds: on its right, what the «when» reads on its left. */
function limitedOnly(expr: Expr): Set<string> {
  if (expr.k !== "implies") return new Set();
  const when = refsOf(expr.a);
  return new Set([...refsOf(expr.b)].filter((id) => !when.has(id)));
}

export function acrossGraph(
  model: Model,
  edges: GraphEdge[],
  rows: (kind: NodeKind, id: string) => number | undefined = () => undefined,
): ModelGraph {
  // Too many to follow one by one, or nothing in the middle: the model's own columns.
  if (edges.length > CROWDED || model.rules.length + model.constraints.length === 0)
    return modelGraph(model, edges, rows);

  const limited = new Map(model.constraints.map((c) => [c.id, limitedOnly(c.expr)]));
  /** On which side of its Rule or Constraint an edge's attribute stands. */
  const sideOf = (e: GraphEdge): Side =>
    e.kind === "changes" || (e.target.kind === "constraint" && limited.get(e.target.id)?.has(e.source.id))
      ? "right"
      : "left";
  const on: Record<Side, Set<string>> = { left: new Set(), right: new Set() };
  for (const e of edges) {
    if (e.kind === "switches") continue;
    const attribute = e.kind === "changes" ? e.target : e.source;
    if (attribute.kind === "attribute") on[sideOf(e)].add(attribute.id);
  }
  // Linked to nothing: with what is read.
  for (const a of model.attributes) if (!on.left.has(a.id) && !on.right.has(a.id)) on.left.add(a.id);

  const known = new Set(model.modules.map((m) => m.id));
  const homeOf = (a: Attribute) => (a.module && known.has(a.module) ? a.module : LOOSE);
  const switched = (id: string) => model.modules.find((m) => m.id === id)?.toggle;
  const column = (side: Side): GraphNode[] =>
    [...model.modules.map((m) => m.id), LOOSE].flatMap((id) => {
      const inside = model.attributes.filter((a) => on[side].has(a.id) && homeOf(a) === id);
      const toggle = switched(id);
      const empty = !model.attributes.some((a) => homeOf(a) === id);
      // A module with none of its attributes here: beside the one that turns it on, or with what is read.
      const here = empty && id !== LOOSE && (toggle && on.right.has(toggle) && !on.left.has(toggle) ? "right" : "left");
      return inside.length || here === side ? [nodeOf("module", id, inside, rows("module", id))] : [];
    });
  const left = column("left");
  const taken = new Set(left.map((n) => n.key));
  const right = column("right").map((n) => (taken.has(n.key) ? { ...n, key: `${n.key}>` } : n));
  const formulas = model.formulas.map((f) => nodeOf("formula", f.id, [], rows("formula", f.id)));
  const logic = [
    ...model.rules.map((r) => nodeOf("rule", r.id, [], rows("rule", r.id))),
    ...model.constraints.map((c) => nodeOf("constraint", c.id, [], rows("constraint", c.id))),
  ];

  const holder = (list: GraphNode[], ref: ElementRef) =>
    list.find((n) => (ref.kind === "attribute" ? n.attributes.some((a) => a.id === ref.id) : n.id === ref.id));
  const ends = new Map<string, { source: string; target: string; back: boolean }>();
  for (const e of edges) {
    if (e.kind === "switches") {
      const side = holder(left, e.source) ? left : right;
      const target = holder(side, e.target) ?? holder(side === left ? right : left, e.target);
      ends.set(e.id, { source: holder(side, e.source)?.key ?? "", target: target?.key ?? "", back: false });
      continue;
    }
    const attribute = e.kind === "changes" ? e.target : e.source;
    const at = attribute.kind === "attribute" ? holder(sideOf(e) === "left" ? left : right, attribute)?.key : undefined;
    ends.set(
      e.id,
      e.kind === "changes"
        ? { source: keyOf(e.source), target: at ?? "", back: false }
        : { source: at ?? keyOf(e.source), target: keyOf(e.target), back: sideOf(e) === "right" },
    );
  }

  const tall = (list: GraphNode[]) => list.reduce((sum, n) => sum + n.height + NODE.gapY, 0);
  const all = [...left, ...formulas, ...logic, ...right];
  const at = new Map(all.map((n) => [n.key, n]));
  /** The height an edge leaves a node at: the attribute's row, or the middle. */
  const heightOf = (key: string, ref: ElementRef) => {
    const n = at.get(key);
    const row = n && ref.kind === "attribute" ? n.attributes.findIndex((a) => a.id === ref.id) : -1;
    return n ? n.y + (row < 0 ? n.height / 2 : NODE.nameHeader + NODE.row * (row + 0.5)) : 0;
  };
  /** Halfway between what a node is linked to among those already placed. */
  const wanted = (placed: GraphNode[]) => {
    const done = new Set(placed.map((n) => n.key));
    return (n: GraphNode) => {
      const ys = edges.flatMap((e) => {
        const end = ends.get(e.id);
        if (!end) return [];
        if (end.source === n.key && done.has(end.target)) return [heightOf(end.target, e.target)];
        if (end.target === n.key && done.has(end.source)) return [heightOf(end.source, e.source)];
        return [];
      });
      return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : n.height / 2;
    };
  };
  // A short first column starts lower, so that what follows can stand in front of it.
  let y = Math.max(0, (Math.max(tall(logic), tall(right)) - tall(left)) / 2);
  for (const n of left) {
    n.y = Math.round(y);
    y += n.height + NODE.gapY;
  }
  const columns = [left, formulas, logic, right];
  columns.forEach((list, i) => {
    if (i) placeColumn(list, wanted(columns.slice(0, i).flat()));
  });

  // Wider than on the whole map: every line has its word.
  const step = NODE.width + NODE.gapX + 36;
  const titles: NonNullable<ModelGraph["titles"]> = [];
  let x = 0;
  for (const [title, list] of [
    ["attributes", left],
    ["formulas", formulas],
    [model.rules.length && model.constraints.length ? "logic" : model.rules.length ? "rules" : "constraints", logic],
    ["attributes", right],
  ] as const) {
    if (!list.length) continue;
    for (const n of list) n.x = x;
    titles.push({ title, x, y: Math.min(...list.map((n) => n.y)) - NODE.title });
    x += step;
  }

  const routes = new Map<string, Route>();
  for (const e of edges) {
    const end = ends.get(e.id);
    const [from, to] = [at.get(end?.source ?? ""), at.get(end?.target ?? "")];
    // From a module to another of the same column: out and back in on the right.
    if (e.kind === "switches" && from && to && from.x === to.x)
      routes.set(e.id, { from: "end", to: "end", lane: from.x + NODE.width + 24, shift: 0 });
  }
  return { nodes: all, edges, ends, titles, ...(routes.size ? { routes } : {}) };
}
