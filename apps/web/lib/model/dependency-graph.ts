/**
 * The model's dependencies on their own (wireframe D38): each attribute a node, not a row of its module, from what is
 * chosen on the left to what follows from it on the right, with what the engine found in between. A projection for
 * reading, like `modelGraph`: the same model always gives the same map.
 */
import type { DraftDiagnostic, DraftDocument } from "@cpq-platform/engine";
import {
  type ColumnTitle,
  type ElementKind,
  type ElementRef,
  edgesOf,
  elementOf,
  type GraphEdge,
  keyOf,
} from "./graph";
import { CROWDED, layOut, placeColumn, type Route } from "./lanes";

type Model = DraftDocument["model"];

export interface DependencyNode {
  key: string;
  ref: ElementRef;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DependencyGraph {
  nodes: DependencyNode[];
  edges: GraphEdge[];
  /** Where each link runs, by its id, when there are enough to be laid out in lanes. */
  routes?: Map<string, Route>;
  /** The columns' names, over them. */
  titles: { title: ColumnTitle; x: number; y: number }[];
}

const NAME = { width: 188, height: 58 };
const SENTENCE = { width: 236, height: 76 };
const GAP = { x: 92, y: 24 };
const TITLE = 40;
const over = (title: ColumnTitle, column: { x: number }[], top = 0) =>
  column.length ? [{ title, x: Math.min(...column.map((n) => n.x)), y: top - TITLE }] : [];

/**
 * Attributes that something reads, formulas, Rules and Constraints, attributes that are only changed: a column each,
 * the Rules and Constraints on more when they are many. A large model is laid out in lanes, like `modelGraph`. `only` keeps the elements it holds and the links between them.
 */
export function dependencyGraph(model: Model, only?: ReadonlySet<string>): DependencyGraph {
  const kept = (ref: ElementRef) => !only || only.has(keyOf(ref));
  // Modules are not on this map.
  const edges = edgesOf(model).filter((e) => e.kind !== "switches" && kept(e.source) && kept(e.target));
  const read = new Set(edges.filter((e) => e.kind === "reads").map((e) => keyOf(e.source)));
  const changed = new Set(edges.filter((e) => e.kind === "changes").map((e) => keyOf(e.target)));
  const nodes = (kind: ElementKind, list: { id: string }[]): DependencyNode[] =>
    list
      .map((x): ElementRef => ({ kind, id: x.id }))
      .filter(kept)
      .map((ref) => ({
        key: keyOf(ref),
        ref,
        x: 0,
        y: 0,
        ...(kind === "rule" || kind === "constraint" ? SENTENCE : NAME),
      }));

  const attributes = nodes("attribute", model.attributes);
  if (edges.length > CROWDED) {
    const formulas = nodes("formula", model.formulas);
    const middle = [...attributes, ...formulas];
    let y = 0;
    for (const n of middle) {
      if (n === formulas[0] && attributes.length) y += TITLE;
      n.y = y;
      y += n.height + GAP.y;
    }
    const left = nodes("rule", model.rules);
    const right = nodes("constraint", model.constraints);
    const all = [...left, ...middle, ...right];
    const at = new Map(all.map((n) => [n.key, n]));
    const routes = layOut(
      { left, middle, right },
      edges.map((e) => ({
        id: e.id,
        kind: e.kind === "changes" ? "changes" : "reads",
        source: keyOf(e.source),
        target: keyOf(e.target),
      })),
      (key) => {
        const n = at.get(key);
        return n ? n.y + n.height / 2 : 0;
      },
    );
    const titles = [
      ...over("rules", left),
      ...over("attributes", attributes),
      ...over("formulas", formulas, formulas[0]?.y),
      ...over("constraints", right),
    ];
    return { nodes: all, edges, routes, titles };
  }
  const inputs = attributes.filter((n) => read.has(n.key) || (only && !changed.has(n.key)));
  const outputs = attributes.filter((n) => !read.has(n.key) && changed.has(n.key));
  const formulas = nodes("formula", model.formulas);
  const logic = [...nodes("rule", model.rules), ...nodes("constraint", model.constraints)];

  const centre = new Map<string, number>();
  const settle = (column: DependencyNode[]) => {
    for (const n of column) centre.set(n.key, n.y + n.height / 2);
  };
  let y = 0;
  for (const n of inputs) {
    n.y = y;
    y += n.height + GAP.y;
  }
  settle(inputs);
  const tall = Math.max(y, only ? 1 : 640);
  const wanted = (n: DependencyNode) => {
    const at = edges.flatMap((e) => {
      const other = keyOf(e.target) === n.key ? e.source : keyOf(e.source) === n.key ? e.target : null;
      return (other && centre.get(keyOf(other))) ?? [];
    });
    // Linked to nothing: at the end of its column.
    return at.length ? at.reduce((a, b) => a + b, 0) / at.length : tall;
  };

  let x = inputs.length ? NAME.width + GAP.x : 0;
  const column = (list: DependencyNode[], width: number) => {
    if (!list.length) return;
    placeColumn(list, wanted);
    for (const n of list) n.x = x;
    x += width + GAP.x;
  };
  column(formulas, NAME.width);
  settle(formulas);
  const total = logic.reduce((sum, n) => sum + n.height + GAP.y, 0);
  const columns = Math.max(1, Math.ceil(total / (tall * 1.15)));
  const order = new Map(logic.map((n) => [n.key, wanted(n)]));
  logic.sort((a, b) => (order.get(a.key) ?? 0) - (order.get(b.key) ?? 0));
  for (let c = 0; c < columns; c++)
    column(
      logic.filter((_, i) => i % columns === c),
      SENTENCE.width,
    );
  settle(logic);
  column(outputs, NAME.width);
  const titles = [
    ...over("attributes", inputs),
    ...over("formulas", formulas),
    ...over(
      !logic.some((n) => n.ref.kind === "constraint")
        ? "rules"
        : logic.some((n) => n.ref.kind === "rule")
          ? "logic"
          : "constraints",
      logic,
    ),
    ...over("attributes", outputs),
  ];
  return { nodes: [...inputs, ...formulas, ...logic, ...outputs], edges, titles };
}

export interface Finding {
  key: string;
  /** `never`: the engine proves it can't fire. `unused`: nothing tried so far fires it. */
  kind: "cycle" | "conflict" | "never" | "unused" | "error" | "warning";
  /** The elements it is about, the first one first. Empty when it is about the whole model. */
  refs: ElementRef[];
  /** In a conflict, the attribute the Rules disagree on. */
  over?: string;
  /** What the engine said, for what has no sentence here. */
  said?: DraftDiagnostic;
}

const KINDS: Partial<Record<string, Finding["kind"]>> = {
  formula_cycle: "cycle",
  conflicting_rules: "conflict",
  ambiguous_defaults: "conflict",
  contradiction: "conflict",
  unreachable_rule: "never",
};
const RANK: Record<Finding["kind"], number> = { cycle: 0, error: 1, conflict: 2, warning: 3, never: 4, unused: 5 };

/** What to look at, the worst first: the engine's diagnostics, then the Rules that nothing has set off so far. */
export function findingsOf(model: Model, diagnostics: DraftDiagnostic[], unused: string[]): Finding[] {
  const found = diagnostics.map((d): Finding => {
    const named = [d.where, ...(d.related ?? [])].flatMap((where) => {
      const ref = where ? elementOf(model, { ...d, where }) : null;
      return ref ? [ref] : [];
    });
    const refs = [...new Map(named.map((r) => [keyOf(r), r])).values()];
    const kind = KINDS[d.code] ?? d.level;
    return {
      key: [d.code, d.where, ...(d.related ?? [])].join(" "),
      kind,
      refs,
      over:
        d.code === "conflicting_rules" || d.code === "ambiguous_defaults" ? contested(model, refs, d.code) : undefined,
      said: d,
    };
  });
  const never = new Set(found.filter((f) => f.kind === "never").flatMap((f) => f.refs.map(keyOf)));
  const idle = unused
    .filter((id) => !never.has(`rule:${id}`))
    .map((id): Finding => ({ key: `unused ${id}`, kind: "unused", refs: [{ kind: "rule", id }] }));
  return [...found, ...idle].sort((a, b) => RANK[a.kind] - RANK[b.kind]);
}

/** The attribute every Rule of a conflict acts on in the way they disagree about. */
function contested(model: Model, refs: ElementRef[], code: string): string | undefined {
  const acted = refs
    .filter((r) => r.kind === "rule")
    .map((r) =>
      (model.rules.find((x) => x.id === r.id)?.actions ?? [])
        .filter((a) =>
          code === "ambiguous_defaults" ? a.do === "setDefault" : a.do === "require" || a.do === "exclude",
        )
        .map((a) => a.attr),
    );
  return acted[0]?.find((attr) => acted.every((list) => list.includes(attr)));
}

/** The keys of what a finding is about, the attribute in dispute included. */
export const keysOf = (f: Finding) => [...f.refs.map(keyOf), ...(f.over ? [`attribute:${f.over}`] : [])];

/** The part of the model the findings are about, with what is linked to it: «Solo problemi». */
export function aroundFindings(model: Model, findings: Finding[]): Set<string> {
  const core = new Set(findings.flatMap(keysOf));
  const near = new Set(core);
  for (const e of edgesOf(model)) {
    const [s, t] = [keyOf(e.source), keyOf(e.target)];
    if (core.has(s) || core.has(t)) near.add(s).add(t);
  }
  return near;
}
