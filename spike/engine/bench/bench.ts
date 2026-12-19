/**
 * Budget check (master prompt §5.3): availableValues under 50 ms p95 on a model with
 * 50 attributes and 200 rules, in Node, no I/O.
 *
 * States come from random configuration walks (0 to all attributes decided). Each state is
 * timed separately; the walk itself is not timed.  Usage: pnpm bench [--quick]
 */
import { compile, availableValues, evaluate, validateModel } from "../src/engine.js";
import type { CompiledModel } from "../src/compile.js";
import type { Selections } from "../src/schema.js";
import { pergolaCm, windowCm } from "../test/helpers.js";
import { randomWalk } from "../test/walk.js";
import { syntheticModel } from "./synthetic.js";

const quick = process.argv.includes("--quick");
const SEEDS = quick ? [1, 2] : [1, 2, 3, 4, 5];
const WALKS = quick ? 10 : 30;

function pct(xs: number[], p: number) {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))]!;
}
const fmt = (x: number) => x.toFixed(2).padStart(7);

function states(cm: CompiledModel, walks: number): Selections[] {
  const out: Selections[] = [];
  for (let s = 1; s <= walks; s++) for (const st of randomWalk(cm, s * 7919, 100, { lookahead: true }).steps) out.push(st.selections);
  return out;
}

function time(label: string, cm: CompiledModel, sts: Selections[], f: (s: Selections) => unknown) {
  for (const s of sts.slice(0, 20)) f(s); // warm-up (JIT)
  const ts: number[] = [];
  for (const s of sts) {
    const t0 = performance.now();
    f(s);
    ts.push(performance.now() - t0);
  }
  console.log(`${label.padEnd(44)} n=${String(ts.length).padStart(5)}  p50 ${fmt(pct(ts, 0.5))}  p95 ${fmt(pct(ts, 0.95))}  p99 ${fmt(pct(ts, 0.99))}  max ${fmt(Math.max(...ts))} ms`);
  return pct(ts, 0.95);
}

console.log(`node ${process.version}, ${process.arch}\n`);
let worstP95 = 0;
for (const [name, cm] of [
  ["finestra (16 attr, 22 constraint/rules)", windowCm()],
  ["tenda_pergola (18 attr, 28 constraint/rules)", pergolaCm()],
] as const) {
  const sts = states(cm, WALKS);
  time(`${name} availableValues`, cm, sts, (s) => availableValues(cm, s));
}
console.log("");
for (const seed of SEEDS) {
  const cm = compile(syntheticModel({ seed }));
  const diag = validateModel(cm);
  const errors = diag.diagnostics.filter((d) => d.level === "error");
  if (errors.length) throw new Error(`synthetic ${seed}: ${JSON.stringify(errors)}`);
  const sts = states(cm, WALKS);
  const label = `synthetic#${seed} (${cm.attrs.length} attr, ${cm.hard.length + cm.soft.length + cm.defaults.length} rules)`;
  worstP95 = Math.max(worstP95, time(`${label} availableValues`, cm, sts, (s) => availableValues(cm, s)));
  time(`${label} … without lookahead`, cm, sts, (s) => availableValues(cm, s, { lookahead: false }));
  time(`${label} evaluate`, cm, sts, (s) => evaluate(cm, s));
  time(`${label} … with alternatives`, cm, sts.filter((_, i) => i % 4 === 0), (s) => availableValues(cm, s, { alternatives: true }));
}
console.log(`\nworst p95 availableValues (synthetic, with lookahead): ${worstP95.toFixed(2)} ms — budget 50 ms: ${worstP95 < 50 ? "OK" : "OVER"}`);
