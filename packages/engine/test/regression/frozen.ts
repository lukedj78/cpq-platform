/**
 * Engine regression on saved models (roadmap F1.7.4, master prompt §10): the principle «same
 * inputs + same model version = same result» checked across engine changes.
 *
 * `frozen.json` holds frozen copies of models (the built-in packs' products as they were when
 * frozen), fixed selections for each, and the result the engine gave. The test re-evaluates and
 * must find the same result, byte for byte. The copies never follow later edits of the packs:
 * they stand for versions customers already published.
 *
 *   pnpm --filter @cpq-platform/engine regression:add     freeze products not frozen yet (new selections)
 *   pnpm --filter @cpq-platform/engine regression:accept  recompute every expected result (a deliberate
 *                                                     engine change: review the diff in the PR)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { builtInPacks } from "../../sectors/packs.ts";
import type { DraftDocument } from "../../src/commands.ts";
import { compile, evaluate } from "../../src/engine.ts";
import { price } from "../../src/price.ts";
import type { Selections } from "../../src/schema.ts";
import { randomWalk } from "../../src/walk.ts";

export interface FrozenCase {
  selections: Selections;
  expected: unknown;
}
export interface FrozenModel {
  id: string;
  document: DraftDocument;
  cases: FrozenCase[];
}

export const FROZEN_PATH = new URL("./frozen.json", import.meta.url).pathname;
/** Prices are computed on a fixed date, so a price list's validity never moves the result. */
export const PRICE_DATE = "2027-03-01";

export function loadFrozen(): FrozenModel[] {
  return JSON.parse(readFileSync(FROZEN_PATH, "utf8")) as FrozenModel[];
}

/** What is compared: the evaluation and the price, through JSON (bigints are strings already). */
export function outcome(doc: DraftDocument, selections: Selections): unknown {
  const cm = compile(doc.model);
  const evaluation = evaluate(cm, selections);
  const priced = doc.priceLists.length ? price(cm, doc.priceLists, selections, { date: PRICE_DATE }) : null;
  return JSON.parse(JSON.stringify({ evaluation, price: priced }));
}

/** Fixed selections for a model: the end of 8 seeded walks, and the half-way point of 4 of them. */
function casesFor(doc: DraftDocument): Selections[] {
  const cm = compile(doc.model);
  const out: Selections[] = [{}];
  for (let seed = 1; seed <= 8; seed++) {
    const { steps } = randomWalk(cm, seed * 7919);
    out.push(steps.at(-1)!.selections);
    if (seed <= 4) out.push(steps[Math.floor(steps.length / 2)]!.selections);
  }
  // Up to 4 invalid configurations: a full one with one choice changed to a value it forbids.
  const full = out[1]!;
  let invalid = 0;
  for (const a of cm.attrs) {
    if (a.def.type !== "enum") continue;
    for (const o of a.def.options) {
      const s = { ...full, [a.def.id]: o.id };
      if (invalid < 4 && evaluate(cm, s).status === "invalid") {
        out.push(s);
        invalid++;
      }
    }
  }
  const seen = new Set<string>();
  return out.filter((s) => {
    const k = JSON.stringify(s);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

if (process.argv[1]?.endsWith("frozen.ts")) {
  const mode = process.argv[2];
  let frozen: FrozenModel[] = [];
  try {
    frozen = loadFrozen();
  } catch {
    frozen = [];
  }
  if (mode === "--add") {
    for (const p of builtInPacks.flatMap((b) => b.products)) {
      if (frozen.some((f) => f.id === p.id)) continue;
      const document = JSON.parse(JSON.stringify(p.document)) as DraftDocument;
      frozen.push({
        id: p.id,
        document,
        cases: casesFor(document).map((selections) => ({ selections, expected: outcome(document, selections) })),
      });
    }
  } else if (mode === "--accept") {
    for (const f of frozen) for (const c of f.cases) c.expected = outcome(f.document, c.selections);
  } else {
    console.error("usage: frozen.ts --add | --accept");
    process.exit(1);
  }
  frozen.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  writeFileSync(FROZEN_PATH, `${JSON.stringify(frozen)}\n`);
  console.log(`${frozen.length} frozen models, ${frozen.reduce((n, f) => n + f.cases.length, 0)} cases`);
}
