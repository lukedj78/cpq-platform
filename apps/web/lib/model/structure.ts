/**
 * What the product's modules are and how they hang together (wireframe D39): an attribute that the Rules or Constraints
 * of another module read is something its own module provides and the other one requires. Read off the model as it is,
 * nothing is declared for it. A projection for reading, like `modelGraph`: the same model always gives the same map.
 */
import { type DraftDocument, refsOf } from "@cpq-platform/engine";
import { type ElementRef, keyOf, LOOSE } from "./graph";
import { layOut, type Route } from "./lanes";

type Model = DraftDocument["model"];

/** An attribute that ties modules together, or an id that something still reads and no module has. */
export interface Shared {
  id: string;
  /** The module it belongs to; null when nothing provides it. */
  provider: string | null;
  /** The other modules that need it, in the model's order. */
  requirers: string[];
  /** The Rules and Constraints that need it, and the modules it turns on. */
  by: ElementRef[];
}

export interface Structure {
  modules: { id: string; label: string; attributes: number; toggle?: string; provides: string[]; requires: string[] }[];
  shared: Shared[];
}

/**
 * A Rule makes the modules of the attributes it changes need what its condition reads. A Constraint ties its
 * attributes with no direction: the first of their modules, in the order the model asks them, provides to the others.
 */
export function structureOf(model: Model): Structure {
  const attributes = new Map(model.attributes.map((a) => [a.id, a]));
  const formulas = new Map(model.formulas.map((f) => [f.id, f]));
  const known = new Set(model.modules.map((m) => m.id));
  const order = [...model.modules.map((m) => m.id), LOOSE];
  const moduleOf = (id: string) => {
    const module = attributes.get(id)?.module;
    return module && known.has(module) ? module : LOOSE;
  };
  /** What an expression reads in the end: a formula stands for what it is made of. */
  const inputs = (expr: Parameters<typeof refsOf>[0], seen = new Set<string>()): string[] =>
    [...refsOf(expr)].flatMap((id) => {
      const formula = formulas.get(id);
      if (!formula) return [id];
      if (seen.has(id)) return [];
      seen.add(id);
      return inputs(formula.expr, seen);
    });

  const found = new Map<string, { requirers: Set<string>; by: Map<string, ElementRef> }>();
  const need = (id: string, modules: string[], by: ElementRef) => {
    const provider = attributes.has(id) ? moduleOf(id) : null;
    const others = modules.filter((m) => m !== provider);
    // Used only at home it ties nothing; one that nobody provides is always worth saying.
    if (provider !== null && !others.length) return;
    const at = found.get(id) ?? { requirers: new Set(), by: new Map() };
    for (const m of others) at.requirers.add(m);
    at.by.set(keyOf(by), by);
    found.set(id, at);
  };
  const owner = (module: string | undefined) => (module && known.has(module) ? [module] : []);
  for (const r of model.rules) {
    const changed = r.actions.filter((a) => attributes.has(a.attr)).map((a) => moduleOf(a.attr));
    for (const id of inputs(r.when)) need(id, changed.length ? changed : owner(r.module), { kind: "rule", id: r.id });
  }
  for (const c of model.constraints) {
    const read = [...new Set(inputs(c.expr))];
    const modules = read.filter((id) => attributes.has(id)).map(moduleOf);
    for (const id of read) {
      const at = order.indexOf(moduleOf(id));
      const later = attributes.has(id) ? modules.filter((m) => order.indexOf(m) > at) : modules;
      need(id, later.length || attributes.has(id) ? later : owner(c.module), { kind: "constraint", id: c.id });
    }
  }

  // A module that is there only with a yes needs who asks the question.
  for (const m of model.modules) if (m.toggle) need(m.toggle, [m.id], { kind: "module", id: m.id });

  const place = new Map(model.attributes.map((a, i) => [a.id, i]));
  const shared = [...found]
    .map(
      ([id, { requirers, by }]): Shared => ({
        id,
        provider: attributes.has(id) ? moduleOf(id) : null,
        requirers: order.filter((m) => requirers.has(m)),
        by: [...by.values()],
      }),
    )
    // What nobody provides first, then as the model asks them.
    .sort((a, b) => (place.get(a.id) ?? -1) - (place.get(b.id) ?? -1) || a.id.localeCompare(b.id));

  const loose = model.attributes.some((a) => moduleOf(a.id) === LOOSE);
  const listed = [...model.modules, ...(loose ? [{ id: LOOSE, label: undefined, toggle: undefined }] : [])];
  return {
    modules: listed.map((m) => ({
      id: m.id,
      label: m.label ?? m.id,
      toggle: m.toggle,
      attributes: model.attributes.filter((a) => moduleOf(a.id) === m.id).length,
      provides: shared.filter((s) => s.provider === m.id).map((s) => s.id),
      requires: shared.filter((s) => s.requirers.includes(m.id)).map((s) => s.id),
    })),
    shared,
  };
}

export type StructureKind = "product" | "module" | "shared";
export interface StructureNode {
  key: string;
  kind: StructureKind;
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface StructureEdge {
  id: string;
  kind: "contains" | "provides" | "requires";
  source: string;
  target: string;
  route?: Route;
}

/** The board's measures (D39): a card with a name and two rows, and a pill. */
const CARD = { product: 188, module: 220, header: 58, height: 120, gap: 20 } as const;
const PILL = { width: 200, height: 36 } as const;
const WORD = 64;
export const PRODUCT = "product";
export const moduleKey = (id: string) => `module:${id}`;
export const sharedKey = (id: string) => `shared:${id}`;

/** The product, its modules down the middle, what ties them on the right; the links run in the lanes between. */
export function structureGraph({ modules, shared }: Structure): { nodes: StructureNode[]; edges: StructureEdge[] } {
  const card = (kind: "product" | "module", key: string, id: string, y = 0): StructureNode => ({
    key,
    kind,
    id,
    x: 0,
    y,
    width: CARD[kind],
    height: CARD.height,
  });
  const middle = modules.map((m, i) => card("module", moduleKey(m.id), m.id, i * (CARD.height + CARD.gap)));
  const left = [card("product", PRODUCT, PRODUCT)];
  const right = shared.map(
    (s): StructureNode => ({ key: sharedKey(s.id), kind: "shared", id: s.id, x: 0, y: 0, ...PILL }),
  );
  const edges: StructureEdge[] = [
    ...modules.map((m) => ({
      id: `contains:${m.id}`,
      kind: "contains" as const,
      source: PRODUCT,
      target: moduleKey(m.id),
    })),
    ...shared.flatMap((s) => [
      ...(s.provider === null
        ? []
        : [
            {
              id: `provides:${s.id}`,
              kind: "provides" as const,
              source: moduleKey(s.provider),
              target: sharedKey(s.id),
            },
          ]),
      ...s.requirers.map((m) => ({
        id: `requires:${m}>${s.id}`,
        kind: "requires" as const,
        source: moduleKey(m),
        target: sharedKey(s.id),
      })),
    ]),
  ];
  const nodes = [...left, ...middle, ...right];
  const at = new Map(nodes.map((n) => [n.key, n]));
  const routes = layOut(
    { left, middle, right },
    // One lane for all a module provides, one for all that require the same thing.
    edges.map((e) => ({ ...e, kind: e.kind === "requires" ? "changes" : "reads" })),
    (key) => {
      const n = at.get(key);
      return n ? n.y + (n.kind === "shared" ? n.height : CARD.header) / 2 : 0;
    },
    // Here it is the modules that say what they do: «fornisce», «richiede».
    { near: WORD, far: WORD },
  );
  return { nodes, edges: edges.map((e) => ({ ...e, route: routes.get(e.id) })) };
}
