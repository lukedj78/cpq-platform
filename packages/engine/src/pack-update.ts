/**
 * Updating a product to a newer version of the industry pack it started from (boards D45, D46).
 *
 * A product made from a pack is the tenant's own copy: a new pack version never changes it. This
 * module compares three documents, element by element and by id:
 *   - base: the product as the pack version it started from had it;
 *   - pack: the same product in the newer pack version;
 *   - mine: the product's latest published version.
 * Every element the pack changed is a change the modeler can take. When the tenant changed the same
 * element too, in another way, it is a conflict, and the tenant's side is kept unless they choose the
 * pack's. The choices become model commands (ADR 0004) for a new draft: nothing changes by itself.
 *
 * Pure and deterministic: same three documents and choices, same commands. It reads documents only,
 * never sector code. The product's name is always the tenant's.
 */
import type { DraftDocument, ModelCommand } from "./commands.ts";

export type PackElementKind =
  "module" | "attribute" | "formula" | "constraint" | "rule" | "priceList" | "priceRule" | "visual" | "drawing";

/** What happened to an element on one side, against the base. */
export type SideChange = "unchanged" | "added" | "modified" | "removed";

export interface PackChange {
  /** Stable key of the element: `<kind>:<id>`, `priceRule:<list>/<id>`, `visual`, `drawing`. */
  key: string;
  kind: PackElementKind;
  id: string;
  /** For a price rule, the price list it belongs to. */
  priceList?: string;
  /** What the pack did to the element between the two versions. */
  pack: Exclude<SideChange, "unchanged">;
  /** What the tenant did to it since the product was created. */
  mine: SideChange;
  /** Both sides changed it, differently: the tenant picks one. */
  conflict: boolean;
  before: unknown;
  after: unknown;
  current: unknown;
}

export interface PackUpdate {
  changes: PackChange[];
  /** Elements only the tenant changed: they stay as they are. */
  keptMine: number;
  /** The pack's order of modules and attributes: the steps and fields of the configurator follow it. */
  order?: { modules: string[]; attributes: string[] };
}

/** Which side to take, per change key. Default: the pack's when there is no conflict, the tenant's when there is. */
export type PackUpdateChoices = Readonly<Record<string, "pack" | "mine">>;

export type Elements = Map<string, { kind: PackElementKind; id: string; priceList?: string; value: unknown }>;

// The order commands apply in: what others refer to is added first and removed last.
export const ORDER: readonly PackElementKind[] = [
  "module",
  "attribute",
  "formula",
  "constraint",
  "rule",
  "priceList",
  "priceRule",
  "visual",
  "drawing",
];

export function elements(doc: DraftDocument): Elements {
  const out: Elements = new Map();
  const m = doc.model;
  const put = (kind: PackElementKind, id: string, value: unknown, priceList?: string) =>
    out.set(kind === "priceRule" ? `priceRule:${priceList}/${id}` : `${kind}:${id}`, { kind, id, priceList, value });
  for (const x of m.modules) put("module", x.id, x);
  for (const x of m.attributes) put("attribute", x.id, x);
  for (const x of m.formulas) put("formula", x.id, x);
  for (const x of m.constraints) put("constraint", x.id, x);
  for (const x of m.rules) put("rule", x.id, x);
  for (const pl of doc.priceLists) {
    const { rules, ...head } = pl;
    put("priceList", pl.id, head);
    for (const r of rules) put("priceRule", r.id, r, pl.id);
  }
  if (m.visual) out.set("visual", { kind: "visual", id: "visual", value: m.visual });
  if (m.drawing) out.set("drawing", { kind: "drawing", id: "drawing", value: m.drawing });
  return out;
}

/** JSON with sorted keys, so two equal values compare equal whatever their key order. */
export function canonical(x: unknown): string {
  if (x === undefined) return "null";
  if (Array.isArray(x)) return `[${x.map(canonical).join(",")}]`;
  if (x !== null && typeof x === "object")
    return `{${Object.keys(x)
      .filter((k) => (x as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical((x as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  return JSON.stringify(x);
}
export const same = (a: unknown, b: unknown) => canonical(a) === canonical(b);

export function side(base: unknown, now: unknown): SideChange {
  if (base === undefined) return now === undefined ? "unchanged" : "added";
  if (now === undefined) return "removed";
  return same(base, now) ? "unchanged" : "modified";
}

const rank = (c: PackChange) => ORDER.indexOf(c.kind);

/** The pack's changes between `base` and `pack`, set against the tenant's own (`mine`). */
export function diffPackUpdate(base: DraftDocument, pack: DraftDocument, mine: DraftDocument): PackUpdate {
  const b = elements(base);
  const p = elements(pack);
  const t = elements(mine);
  // A product made before a pack's drawing was copied over (F3.10) has none: it never removed it, it never had it.
  // The pack's drawing reaches it as an addition, so a pack update can bring the 3D view to it.
  if (!t.has("visual")) b.delete("visual");
  const keys = [...new Set([...b.keys(), ...p.keys()])];
  const changes: PackChange[] = [];
  for (const key of keys) {
    const before = b.get(key)?.value;
    const after = p.get(key)?.value;
    const packSide = side(before, after);
    if (packSide === "unchanged") continue;
    const current = t.get(key)?.value;
    // The tenant already has exactly what the pack now has: nothing to take.
    if (same(current, after)) continue;
    const meta = (p.get(key) ?? b.get(key))!;
    let mineSide = side(before, current);
    // Removing a price list removes its rules: if the tenant changed any of them, that is theirs too.
    if (meta.kind === "priceList" && packSide === "removed" && mineSide === "unchanged") {
      const prefix = `priceRule:${meta.id}/`;
      const touched = [...new Set([...b.keys(), ...t.keys()])].some(
        (k) => k.startsWith(prefix) && side(b.get(k)?.value, t.get(k)?.value) !== "unchanged",
      );
      if (touched) mineSide = "modified";
    }
    changes.push({
      key,
      kind: meta.kind,
      id: meta.id,
      ...(meta.priceList ? { priceList: meta.priceList } : {}),
      pack: packSide,
      mine: mineSide,
      conflict: mineSide !== "unchanged",
      before: before ?? null,
      after: after ?? null,
      current: current ?? null,
    });
  }
  changes.sort((x, y) => rank(x) - rank(y) || x.key.localeCompare(y.key));
  // What only the tenant changed stays as it is.
  let keptMine = 0;
  for (const key of new Set([...b.keys(), ...t.keys()]))
    if (
      side(b.get(key)?.value, t.get(key)?.value) !== "unchanged" &&
      side(b.get(key)?.value, p.get(key)?.value) === "unchanged"
    )
      keptMine++;
  return {
    changes,
    keptMine,
    order: { modules: pack.model.modules.map((x) => x.id), attributes: pack.model.attributes.map((x) => x.id) },
  };
}

/** The side a change takes with these choices. */
export function chosenSide(c: PackChange, choices: PackUpdateChoices = {}): "pack" | "mine" {
  return choices[c.key] ?? (c.conflict ? "mine" : "pack");
}

/**
 * The model commands that bring `mine` to the chosen sides: added and modified elements first, in
 * reference order, then removals in reverse order, so nothing is ever referenced before it exists.
 */
export function packUpdateCommands(
  mine: DraftDocument,
  update: PackUpdate,
  choices: PackUpdateChoices = {},
): ModelCommand[] {
  const taken = update.changes.filter((c) => chosenSide(c, choices) === "pack");
  // A price rule lives in its list: once the list is gone, or was never taken, its rules have nowhere to go.
  const lists = new Set(mine.priceLists.map((x) => x.id));
  for (const c of taken)
    if (c.kind === "priceList") {
      if (c.after === null) lists.delete(c.id);
      else lists.add(c.id);
    }
  const puts: ModelCommand[] = [];
  const removes: ModelCommand[] = [];
  for (const c of taken) {
    if (c.kind === "priceRule" && !lists.has(c.priceList!)) continue;
    if (c.after === null) {
      if (c.current !== null) removes.push(removeCommand(c));
    } else puts.push(putCommand(mine, c, c.current === null ? "add" : "update"));
  }
  removes.reverse();
  // Added modules and attributes take their place in the pack's order, not at the end: one reorder, when needed.
  const order: ModelCommand[] = [];
  if (update.order) {
    const after = (kind: "module" | "attribute", ids: string[]) => {
      const gone = new Set(taken.filter((c) => c.kind === kind && c.after === null).map((c) => c.id));
      const added = taken.filter((c) => c.kind === kind && c.after !== null && c.current === null).map((c) => c.id);
      return [...ids.filter((x) => !gone.has(x)), ...added];
    };
    const inPackOrder = (ids: string[], pack: string[]) => {
      const at = new Map(pack.map((x, i) => [x, i]));
      return [...ids].sort((a, b) => (at.get(a) ?? pack.length) - (at.get(b) ?? pack.length));
    };
    const modules = after(
      "module",
      mine.model.modules.map((x) => x.id),
    );
    const attributes = after(
      "attribute",
      mine.model.attributes.map((x) => x.id),
    );
    const same = (a: string[], b: string[]) => a.every((x, i) => x === b[i]);
    if (
      !same(modules, inPackOrder(modules, update.order.modules)) ||
      !same(attributes, inPackOrder(attributes, update.order.attributes))
    )
      order.push({ type: "model.reorder", modules: update.order.modules, attributes: update.order.attributes });
  }
  return [...puts, ...removes, ...order];
}

function putCommand(mine: DraftDocument, c: PackChange, how: "add" | "update"): ModelCommand {
  const v = c.after as never;
  switch (c.kind) {
    case "module":
      return { type: `module.${how}`, module: v };
    case "attribute":
      return { type: `attribute.${how}`, attribute: v };
    case "formula":
      return { type: `formula.${how}`, formula: v };
    case "constraint":
      return { type: `constraint.${how}`, constraint: v };
    case "rule":
      return { type: `rule.${how}`, rule: v };
    case "priceList": {
      // The list's own fields; its rules are changes of their own. A new list starts empty.
      const head = c.after as Record<string, unknown>;
      const rules = how === "update" ? (mine.priceLists.find((x) => x.id === c.id)?.rules ?? []) : [];
      return { type: `priceList.${how}`, priceList: { ...head, rules } as never };
    }
    case "priceRule":
      return { type: `priceRule.${how}`, priceList: c.priceList!, rule: v };
    case "visual":
      return { type: "visual.set", visual: v };
    case "drawing":
      return { type: "drawing.set", drawing: v };
  }
}

function removeCommand(c: PackChange): ModelCommand {
  switch (c.kind) {
    case "priceRule":
      return { type: "priceRule.remove", priceList: c.priceList!, id: c.id };
    case "visual":
      return { type: "visual.set", visual: null };
    case "drawing":
      return { type: "drawing.set", drawing: null };
    default:
      return { type: `${c.kind}.remove`, id: c.id } as ModelCommand;
  }
}
