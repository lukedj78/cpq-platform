/**
 * Bringing a model file into a draft (board D33). The file never takes the draft's place: it becomes the model
 * commands (ADR 0004) that lead the draft to it, so an import goes through the engine, is undone, reviewed and
 * published like any other change. An empty draft has a shorter way, commandsFor().
 *
 * The product stays itself: its id, its name and its version number are not the file's.
 *
 * Pure and deterministic: same draft and same file, same commands.
 */
import type { DraftDocument, ModelCommand } from "./commands.ts";
import { same } from "./pack-update.ts";

type Listed = { id: string };

interface Steps {
  removes: ModelCommand[];
  puts: ModelCommand[];
}

/**
 * One list of elements led to the file's. An element that stays is updated where it is; from the first one the file has
 * in another place on, they are taken out and put back in the file's order, because a list's order can decide a result.
 */
function lead<T extends Listed>(
  mine: readonly T[],
  file: readonly T[],
  command: { add: (x: T) => ModelCommand; update: (x: T) => ModelCommand; remove: (id: string) => ModelCommand },
  /** The list has a command of its own that orders it: nothing is taken out for its place alone. */
  ordered = false,
): Steps {
  const wanted = new Set(file.map((x) => x.id));
  const staying = mine.filter((x) => wanted.has(x.id));
  const moved = ordered ? -1 : staying.findIndex((x, i) => x.id !== file[i]?.id);
  const kept = new Map((moved < 0 ? staying : staying.slice(0, moved)).map((x) => [x.id, x]));
  return {
    removes: mine.filter((x) => !kept.has(x.id)).map((x) => command.remove(x.id)),
    puts: file.flatMap((x) => {
      const now = kept.get(x.id);
      if (!now) return [command.add(x)];
      return same(now, x) ? [] : [command.update(x)];
    }),
  };
}

export function importCommands(mine: DraftDocument, file: DraftDocument): ModelCommand[] {
  const m = mine.model;
  const f = file.model;
  // A price list says which product it belongs to: now this one.
  const priceLists = file.priceLists.map((x) => ({ ...x, productId: m.id }));
  const lists: Steps[] = [
    lead(m.tables, f.tables, {
      add: (table) => ({ type: "table.add", table }),
      update: (table) => ({ type: "table.update", table }),
      remove: (id) => ({ type: "table.remove", id }),
    }),
    lead(
      m.modules,
      f.modules,
      {
        add: (module) => ({ type: "module.add", module }),
        update: (module) => ({ type: "module.update", module }),
        remove: (id) => ({ type: "module.remove", id }),
      },
      true,
    ),
    lead(
      m.attributes,
      f.attributes,
      {
        add: (attribute) => ({ type: "attribute.add", attribute }),
        update: (attribute) => ({ type: "attribute.update", attribute }),
        remove: (id) => ({ type: "attribute.remove", id }),
      },
      true,
    ),
    lead(m.formulas, f.formulas, {
      add: (formula) => ({ type: "formula.add", formula }),
      update: (formula) => ({ type: "formula.update", formula }),
      remove: (id) => ({ type: "formula.remove", id }),
    }),
    lead(m.constraints, f.constraints, {
      add: (constraint) => ({ type: "constraint.add", constraint }),
      update: (constraint) => ({ type: "constraint.update", constraint }),
      remove: (id) => ({ type: "constraint.remove", id }),
    }),
    lead(m.rules, f.rules, {
      add: (rule) => ({ type: "rule.add", rule }),
      update: (rule) => ({ type: "rule.update", rule }),
      remove: (id) => ({ type: "rule.remove", id }),
    }),
    lead(mine.priceLists, priceLists, {
      add: (priceList) => ({ type: "priceList.add", priceList }),
      update: (priceList) => ({ type: "priceList.update", priceList }),
      remove: (id) => ({ type: "priceList.remove", id }),
    }),
  ];
  const order = (xs: readonly Listed[], ys: readonly Listed[]) => {
    const wanted = new Set(ys.map((y) => y.id));
    const had = new Set(xs.map((x) => x.id));
    const after = [...xs.filter((x) => wanted.has(x.id)), ...ys.filter((y) => !had.has(y.id))];
    return after.every((x, i) => x.id === ys[i]?.id);
  };
  const out: ModelCommand[] = [
    // What refers to others goes first; an id the file uses for another kind of element is free by then.
    ...lists.toReversed().flatMap((x) => x.removes),
    ...lists.flatMap((x) => x.puts),
  ];
  if (!order(m.modules, f.modules) || !order(m.attributes, f.attributes))
    out.push({
      type: "model.reorder",
      modules: f.modules.map((x) => x.id),
      attributes: f.attributes.map((x) => x.id),
    });
  if (!same(m.visual ?? null, f.visual ?? null)) out.push({ type: "visual.set", visual: f.visual ?? null });
  if (!same(m.drawing ?? null, f.drawing ?? null)) out.push({ type: "drawing.set", drawing: f.drawing ?? null });
  return out;
}
