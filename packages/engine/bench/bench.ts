/**
 * Performance budget (master prompt §5.3, roadmap F1.5.5): availableValues under 50 ms p95 on a
 * model with 50 attributes and 200 rules, in Node, no I/O. CI runs `pnpm bench --quick` and fails
 * when the worst p95 goes over the budget.
 *
 * States come from random configuration walks (0 to all attributes decided). Each state is timed
 * separately; the walk itself is not timed. Usage: pnpm bench [--quick] [--budget <ms>]
 */
import type { CompiledModel } from "../src/compile.ts";
import { availableValues, compile, evaluate, validateModel } from "../src/engine.ts";
import type { Selections } from "../src/schema.ts";
import { randomWalk } from "../src/walk.ts";
import { pergolaCm, windowCm } from "../test/helpers.ts";
import { syntheticModel } from "./synthetic.ts";

const args = process.argv.slice(2);
const quick = args.includes("--quick");
const budgetAt = args.indexOf("--budget");
const BUDGET = budgetAt >= 0 ? Number(args[budgetAt + 1]) : 50;
const SEEDS = quick ? [1, 2] : [1, 2, 3, 4, 5];
const WALKS = quick ? 10 : 30;

function pct(xs: number[], p: number) {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))]!;
}
const fmt = (x: number) => x.toFixed(2).padStart(7);

function states(cm: CompiledModel, walks: number): Selections[] {
  const out: Selections[] = [];
  for (let s = 1; s <= walks; s++)
    for (const st of randomWalk(cm, s * 7919, 100, { lookahead: true }).steps) out.push(st.selections);
  return out;
}

function time(label: string, sts: Selections[], f: (s: Selections) => unknown) {
  for (const s of sts.slice(0, 20)) f(s); // warm-up (JIT)
  const ts: number[] = [];
  for (const s of sts) {
    const t0 = performance.now();
    f(s);
    ts.push(performance.now() - t0);
  }
  console.log(
    `${label.padEnd(48)} n=${String(ts.length).padStart(5)}  p50 ${fmt(pct(ts, 0.5))}  p95 ${fmt(pct(ts, 0.95))}  p99 ${fmt(pct(ts, 0.99))}  max ${fmt(Math.max(...ts))} ms`,
  );
  return pct(ts, 0.95);
}

console.log(`node ${process.version}, ${process.arch}${quick ? ", quick" : ""}\n`);
for (const [name, cm] of [
  ["finestra", windowCm()],
  ["tenda_pergola", pergolaCm()],
] as const) {
  const label = `${name} (${cm.attrs.length} attr, ${cm.hard.length + cm.soft.length} constraints/rules)`;
  time(`${label} availableValues`, states(cm, WALKS), (s) => availableValues(cm, s));
}
console.log("");
let worstP95 = 0;
for (const seed of SEEDS) {
  const cm = compile(syntheticModel({ seed }));
  const errors = validateModel(cm).diagnostics.filter((d) => d.level === "error");
  if (errors.length) throw new Error(`synthetic ${seed}: ${JSON.stringify(errors)}`);
  const sts = states(cm, WALKS);
  const label = `synthetic#${seed} (${cm.attrs.length} attr, ${cm.hard.length + cm.soft.length + cm.defaults.length} rules)`;
  worstP95 = Math.max(
    worstP95,
    time(`${label} availableValues`, sts, (s) => availableValues(cm, s)),
  );
  if (!quick) {
    time(`${label} … without lookahead`, sts, (s) => availableValues(cm, s, { lookahead: false }));
    time(`${label} evaluate`, sts, (s) => evaluate(cm, s));
  }
}
const ok = worstP95 < BUDGET;
console.log(
  `\nworst p95 availableValues (synthetic, with lookahead): ${worstP95.toFixed(2)} ms, budget ${BUDGET} ms: ${ok ? "OK" : "OVER"}`,
);
if (!ok) process.exit(1);
