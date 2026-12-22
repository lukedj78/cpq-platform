/**
 * The product model as a map (wireframes D3, D38; roadmap F3.7): Modules with their attributes, formulas, Rules and
 * Constraints as nodes, what each one reads and changes as edges. A projection of the document and of the engine's
 * diagnostics, for reading: it decides nothing. The same model always gives the same map, in the same places.
 */
import { type DraftDiagnostic, type DraftDocument, refsOf } from "@cpq-platform/engine";
import { CROWDED, layOut, placeColumn, type Route } from "./lanes";

type Model = DraftDocument["model"];
export type Attribute = Model["attributes"][number];
export type NodeKind = "module" | "formula" | "rule" | "constraint";
/** What can be chosen on the map: a node, or one attribute inside its module. */
export type ElementKind = NodeKind | "attribute";
export interface ElementRef {
  kind: ElementKind;
  id: string;
}

/** The node of the attributes that belong to no module; no module can have this id (ids are snake_case). */
export const LOOSE = "-";

export interface GraphNode {
  key: string;
  kind: NodeKind;
  id: string;
  /** A module's attributes, in the model's order. */
  attributes: Attribute[];
  x: number;
  y: number;
  height: number;
}

export interface GraphEdge {
  id: string;
  /** `reads`: the target's condition uses the source. `changes`: the Rule acts on the attribute. `switches`: the attribute turns the module on. */
  kind: "reads" | "changes" | "switches";
  source: ElementRef;
  target: ElementRef;
}

/** What a column of a map holds, for the title over it. */
export type ColumnTitle = "attributes" | "formulas" | "rules" | "constraints" | "logic";

export interface ModelGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** Where each link runs, by its id, when the model is large enough to be laid out in lanes. */
  routes?: Map<string, Route>;
  /** Laid out in lanes, all of it. */
  crowded?: boolean;
  /** The nodes a link runs between, by its id, when an element stands in more than one place (`acrossGraph`). */
  ends?: Map<string, { source: string; target: string; back: boolean }>;
  /** What stands under each point: the columns' names. */
  titles?: { title: ColumnTitle; x: number; y: number }[];
}

export const keyOf = (ref: ElementRef) => `${ref.kind}:${ref.id}`;
/** The element a key names, when the model has it. */
export function refOf(model: Model, key: string): ElementRef | null {
  const lists: Record<ElementKind, { id: string }[]> = {
    module: model.modules,
    attribute: model.attributes,
    rule: model.rules,
    constraint: model.constraints,
    formula: model.formulas,
  };
  for (const kind of Object.keys(lists) as ElementKind[])
    for (const { id } of lists[kind]) if (key === `${kind}:${id}`) return { kind, id };
  return null;
}

export const sameElement = (a: ElementRef | null, b: ElementRef | null) =>
  a !== null && b !== null && a.kind === b.kind && a.id === b.id;

/** The boards' measures (D3): a node's width, its header with a sentence of two lines or a name of one, and a row. */
export const NODE = { width: 252, header: 76, nameHeader: 58, row: 31, gapX: 108, gapY: 28, title: 40 } as const;

/** How many rows a node of each kind shows under its title. */
const ROWS: Record<Exclude<NodeKind, "module">, number> = { formula: 0, rule: 1, constraint: 1 };

const headerOf = (kind: NodeKind) => (kind === "rule" || kind === "constraint" ? NODE.header : NODE.nameHeader);

/** A node of the map, not placed yet; `rows` under its title when more than its kind's. */
export const nodeOf = (kind: NodeKind, id: string, attributes: Attribute[] = [], rows?: number): GraphNode => ({
  key: keyOf({ kind, id }),
  kind,
  id,
  attributes,
  x: 0,
  y: 0,
  height: headerOf(kind) + NODE.row * (kind === "module" ? attributes.length : (rows ?? ROWS[kind])),
});

/** The attributes and formulas a Rule, a Constraint or a formula reads, the attributes a Rule changes, the modules an attribute turns on. */
export function edgesOf(model: Model): GraphEdge[] {
  const attributes = new Set(model.attributes.map((a) => a.id));
  const formulas = new Set(model.formulas.map((f) => f.id));
  const edges = new Map<string, GraphEdge>();
  const add = (kind: GraphEdge["kind"], source: ElementRef, target: ElementRef) => {
    const id = `${kind}:${keyOf(source)}>${keyOf(target)}`;
    edges.set(id, { id, kind, source, target });
  };
  const reads = (expr: Parameters<typeof refsOf>[0], target: ElementRef) => {
    for (const id of refsOf(expr)) {
      if (attributes.has(id)) add("reads", { kind: "attribute", id }, target);
      else if (formulas.has(id)) add("reads", { kind: "formula", id }, target);
      // An id nothing answers to has no node to start from: the engine's diagnostic says so on the target.
    }
  };
  for (const f of model.formulas) reads(f.expr, { kind: "formula", id: f.id });
  for (const r of model.rules) {
    reads(r.when, { kind: "rule", id: r.id });
    for (const a of r.actions)
      if (attributes.has(a.attr)) add("changes", { kind: "rule", id: r.id }, { kind: "attribute", id: a.attr });
  }
  for (const c of model.constraints) reads(c.expr, { kind: "constraint", id: c.id });
  for (const m of model.modules)
    if (m.toggle && attributes.has(m.toggle))
      add("switches", { kind: "attribute", id: m.toggle }, { kind: "module", id: m.id });
  return [...edges.values()];
}

/**
 * The map: modules in the model's order down the first column, formulas in the second, Rules and Constraints after
 * them, on as many columns as they need not to run far past the modules. A large model has its modules and formulas in
 * the middle, Rules on the left and Constraints on the right, its links in lanes between them (`lanes.ts`).
 */
export function modelGraph(
  model: Model,
  /** The links to draw when they are not only the model's own (two versions together, D40). */
  edges: GraphEdge[] = edgesOf(model),
  /** Rows under a node's title, when more than its kind's. */
  rows: (kind: NodeKind, id: string) => number | undefined = () => undefined,
): ModelGraph {
  const known = new Set(model.modules.map((m) => m.id));
  const node = (kind: NodeKind, id: string, attributes: Attribute[] = []) =>
    nodeOf(kind, id, attributes, rows(kind, id));

  const modules = model.modules.map((m) =>
    node(
      "module",
      m.id,
      model.attributes.filter((a) => a.module === m.id),
    ),
  );
  const loose = model.attributes.filter((a) => !a.module || !known.has(a.module));
  if (loose.length) modules.push(node("module", LOOSE, loose));

  // Where an attribute's row, or a node, stands: what is linked to it is drawn beside it.
  const centre = new Map<string, number>();
  let y = 0;
  for (const m of modules) {
    m.y = y;
    m.attributes.forEach((a, i) => {
      centre.set(keyOf({ kind: "attribute", id: a.id }), m.y + NODE.nameHeader + NODE.row * (i + 0.5));
    });
    y += m.height + NODE.gapY;
  }
  const modulesHeight = y;

  if (edges.length > CROWDED) {
    const formulas = model.formulas.map((f) => node("formula", f.id));
    if (formulas.length) y += NODE.title;
    const formulasTop = y;
    for (const f of formulas) {
      f.y = y;
      y += f.height + NODE.gapY;
    }
    const rules = model.rules.map((r) => node("rule", r.id));
    const constraints = model.constraints.map((c) => node("constraint", c.id));
    const all = [...modules, ...formulas, ...rules, ...constraints];
    const boxes = new Map(all.map((n) => [n.key, Object.assign(n, { width: NODE.width })]));
    const pick = (list: GraphNode[]) => list.flatMap((n) => boxes.get(n.key) ?? []);
    const routes = layOut(
      { left: pick(rules), middle: pick([...modules, ...formulas]), right: pick(constraints) },
      // What turns a module on leaves its attribute as what reads it does.
      edges.map((e) => ({
        id: e.id,
        kind: e.kind === "changes" ? "changes" : "reads",
        source: keyOf(e.source),
        target: keyOf(e.target),
      })),
      (key) => {
        const n = boxes.get(key);
        return centre.get(key) ?? (n ? n.y + headerOf(n.kind) / 2 : 0);
      },
    );
    const titles = [
      ...over("rules", rules),
      ...over("attributes", modules),
      ...over("formulas", formulas, formulasTop),
      ...over("constraints", constraints),
    ];
    return { nodes: all, edges, routes, crowded: true, titles };
  }

  const linked = (n: GraphNode) => {
    const self = { kind: n.kind, id: n.id };
    const ys = edges.flatMap((e) => {
      const other = sameElement(e.target, self) ? e.source : sameElement(e.source, self) ? e.target : null;
      const at = other ? centre.get(keyOf(other)) : undefined;
      return at === undefined ? [] : [at];
    });
    // Linked to nothing: at the end of its column.
    return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : modulesHeight;
  };

  const step = NODE.width + NODE.gapX;
  let x = step;
  const formulas = model.formulas.map((f) => node("formula", f.id));
  if (formulas.length) {
    placeColumn(formulas, linked);
    for (const f of formulas) {
      f.x = x;
      centre.set(f.key, f.y + f.height / 2);
    }
    x += step;
  }

  const logic = [
    ...model.rules.map((r) => node("rule", r.id)),
    ...model.constraints.map((c) => node("constraint", c.id)),
  ];
  const total = logic.reduce((sum, n) => sum + n.height + NODE.gapY, 0);
  const columns = Math.max(1, Math.ceil(total / Math.max(modulesHeight * 1.15, 720)));
  const wanted = new Map(logic.map((n) => [n.key, linked(n)]));
  logic.sort((a, b) => (wanted.get(a.key) ?? 0) - (wanted.get(b.key) ?? 0));
  for (let c = 0; c < columns; c++) {
    // Dealt in turn, so each column follows the modules from top to bottom.
    const column = logic.filter((_, i) => i % columns === c);
    placeColumn(column, (n) => wanted.get(n.key) ?? 0);
    for (const n of column) n.x = x + step * c;
  }
  // From a module to another of the same column: out and back in on the right.
  const beside: Route = { from: "end", to: "end", lane: NODE.width + 24, shift: 0 };
  const routes = new Map(edges.filter((e) => e.kind === "switches").map((e) => [e.id, beside]));
  const titles = [
    ...over("attributes", modules),
    ...over("formulas", formulas),
    ...over(!model.constraints.length ? "rules" : !model.rules.length ? "constraints" : "logic", logic),
  ];
  return { nodes: [...modules, ...formulas, ...logic], edges, titles, ...(routes.size ? { routes } : {}) };
}

/**
 * The part of the model one element touches: itself, what it reads and changes, what reads and changes it, with only
 * those attributes in their modules. A large model read one element at a time.
 */
export function modelAround(model: Model, ref: ElementRef): Model {
  const near = new Set([keyOf(ref)]);
  for (const e of edgesAround(modelGraph(model), ref)) {
    near.add(keyOf(e.source));
    near.add(keyOf(e.target));
  }
  if (ref.kind === "module")
    for (const a of model.attributes) if ((a.module ?? LOOSE) === ref.id) near.add(`attribute:${a.id}`);
  const keep = <T extends { id: string }>(kind: ElementKind, list: T[]) =>
    list.filter((x) => near.has(keyOf({ kind, id: x.id })));
  const attributes = keep("attribute", model.attributes);
  return {
    ...model,
    modules: model.modules.filter((m) => near.has(`module:${m.id}`) || attributes.some((a) => a.module === m.id)),
    attributes,
    formulas: keep("formula", model.formulas),
    rules: keep("rule", model.rules),
    constraints: keep("constraint", model.constraints),
  };
}

/** A column's title, over its first node: nothing over an empty one. */
function over(title: ColumnTitle, column: { x: number }[], top = 0): NonNullable<ModelGraph["titles"]> {
  return column.length ? [{ title, x: Math.min(...column.map((n) => n.x)), y: top - NODE.title }] : [];
}

/** The nodes that hold an element: more than one when it is both read and changed (`acrossGraph`). */
export const nodeKeysOf = (graph: ModelGraph, ref: ElementRef): string[] =>
  graph.nodes
    .filter((n) =>
      ref.kind === "attribute" ? n.attributes.some((a) => a.id === ref.id) : n.kind === ref.kind && n.id === ref.id,
    )
    .map((n) => n.key);

/** Where a link runs on the map, for `Flow`. */
export function placeOf(graph: ModelGraph, e: GraphEdge) {
  const end = graph.ends?.get(e.id);
  const spot = (ref: ElementRef, key?: string) => ({
    node: key ?? nodeKeyOf(graph, ref) ?? "",
    row: ref.kind === "attribute" ? ref.id : undefined,
  });
  return {
    id: e.id,
    from: spot(e.source, end?.source),
    to: spot(e.target, end?.target),
    direction: (end ? end.back : e.kind === "changes") ? ("back" as const) : ("forward" as const),
    route: graph.routes?.get(e.id),
    // A Constraint holds the attribute: its arrow points there.
    arrow: e.kind === "reads" && e.target.kind === "constraint" ? ("start" as const) : ("end" as const),
    wordAt: e.kind === "changes" ? ("from" as const) : ("to" as const),
  };
}

/** The node an element is drawn in: an attribute's is its module's. */
export function nodeKeyOf(graph: ModelGraph, ref: ElementRef): string | undefined {
  if (ref.kind !== "attribute") return keyOf(ref);
  return graph.nodes.find((n) => n.kind === "module" && n.attributes.some((a) => a.id === ref.id))?.key;
}

/** The edges that touch what is chosen; a module counts the ones of its attributes. */
export function edgesAround(graph: ModelGraph, ref: ElementRef): GraphEdge[] {
  const mine =
    ref.kind === "module"
      ? [
          keyOf(ref),
          ...(graph.nodes.find((n) => n.key === keyOf(ref))?.attributes ?? []).map((a) => `attribute:${a.id}`),
        ]
      : [keyOf(ref)];
  return graph.edges.filter((e) => mine.includes(keyOf(e.source)) || mine.includes(keyOf(e.target)));
}

/** The elements at the other end of an element's edges of a kind, once each: `target` is what reads it or it changes. */
export function neighbours(
  edges: GraphEdge[],
  self: ElementRef,
  kind: GraphEdge["kind"],
  side: "source" | "target",
): ElementRef[] {
  const other = side === "source" ? "target" : "source";
  const refs = edges.filter((e) => e.kind === kind && sameElement(e[other], self));
  return [...new Map(refs.map((e) => [keyOf(e[side]), e[side]])).values()];
}

/** The price lines whose condition or quantity uses an attribute or a formula. */
export function pricesUsing(priceLists: DraftDocument["priceLists"], id: string) {
  return priceLists.flatMap((l) =>
    l.rules.filter((r) => (r.when && refsOf(r.when).has(id)) || (r.type === "perUnit" && refsOf(r.quantity).has(id))),
  );
}

/**
 * The element an engine diagnostic is about, or null when it is about the model as a whole. The engine names it by its
 * id, by kind and id («rule r_07») or, for a document that does not read, by its path («attributes.3.options»).
 */
export function elementOf(model: Model, d: DraftDiagnostic): ElementRef | null {
  if (!d.where) return null;
  const lists = {
    rule: model.rules,
    constraint: model.constraints,
    formula: model.formulas,
    attribute: model.attributes,
    module: model.modules,
  } as const;
  const kinds = Object.keys(lists) as ElementKind[];
  const [head = "", rest = ""] = d.where.split(/[ .]/);
  for (const kind of kinds) {
    if (d.where.startsWith(`${kind} `) && lists[kind].some((x) => x.id === rest)) return { kind, id: rest };
    if (head === `${kind}s` && d.where.includes(".")) {
      const hit = lists[kind][Number(rest)];
      if (hit) return { kind, id: hit.id };
    }
  }
  // A bare id can be both a Rule's and an attribute's: a dead option is always an attribute's.
  const order = d.code === "dead_option" ? (["attribute", ...kinds] as const) : kinds;
  for (const kind of order) if (lists[kind].some((x) => x.id === d.where)) return { kind, id: d.where };
  return null;
}
