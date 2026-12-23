/**
 * Diff between two versions of a product (roadmap F1.7.2): what was added, changed and removed,
 * element by element and by id, and for a changed element which of its fields changed.
 *
 * Pure and deterministic: the same two documents give the same diff, in the same order, whatever
 * the order the elements were declared in. It reads documents only, never sector code.
 */
import type { DraftDocument } from "./commands.ts";
import { canonical, elements, ORDER, type PackElementKind, side } from "./pack-update.ts";

export interface VersionChange {
  /** Stable key of the element: `<kind>:<id>`, `priceRule:<list>/<id>`, `visual`, `drawing`. */
  key: string;
  kind: PackElementKind;
  id: string;
  /** For a price rule, the price list it belongs to. */
  priceList?: string;
  change: "added" | "modified" | "removed";
  /** For a modified element, its top-level fields that differ, sorted. */
  fields?: string[];
  before: unknown;
  after: unknown;
}

export interface VersionDiff {
  /** The product's name changed. */
  label?: { before: string; after: string };
  changes: VersionChange[];
  counts: { added: number; modified: number; removed: number };
}

function changedFields(before: unknown, after: unknown): string[] {
  if (!before || !after || typeof before !== "object" || typeof after !== "object") return [];
  const a = before as Record<string, unknown>;
  const b = after as Record<string, unknown>;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => canonical(a[k]) !== canonical(b[k])).sort();
}

/** What changed from `from` to `to`. */
export function diffVersions(from: DraftDocument, to: DraftDocument): VersionDiff {
  const a = elements(from);
  const b = elements(to);
  const changes: VersionChange[] = [];
  for (const key of new Set([...a.keys(), ...b.keys()])) {
    const before = a.get(key)?.value;
    const after = b.get(key)?.value;
    const change = side(before, after);
    if (change === "unchanged") continue;
    const meta = (b.get(key) ?? a.get(key))!;
    changes.push({
      key,
      kind: meta.kind,
      id: meta.id,
      ...(meta.priceList ? { priceList: meta.priceList } : {}),
      change,
      ...(change === "modified" ? { fields: changedFields(before, after) } : {}),
      before: before ?? null,
      after: after ?? null,
    });
  }
  changes.sort((x, y) => ORDER.indexOf(x.kind) - ORDER.indexOf(y.kind) || (x.key < y.key ? -1 : x.key > y.key ? 1 : 0));
  const counts = { added: 0, modified: 0, removed: 0 };
  for (const c of changes) counts[c.change]++;
  return {
    ...(from.model.label !== to.model.label ? { label: { before: from.model.label, after: to.model.label } } : {}),
    changes,
    counts,
  };
}
