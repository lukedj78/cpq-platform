/**
 * Fixpoint propagation over hard constraints (worklist, deterministic order by constraint id).
 * Each revise = HC4 narrowing + value-support check for finite (enum/boolean) attributes.
 * The result is (generalised) arc consistency per constraint, not global consistency:
 * see REPORT.md for what that means for "dead ends".
 */
import type { CConstraint, CompiledModel } from "./compile.ts";
import { type AV, bitsOf, FALSE, hull, isEmpty, popcount, sameDomain, TRUE } from "./domain.ts";
import { type Env, evalB } from "./eval.ts";
import { narrowBool } from "./narrow.ts";

/** Who removed what: per attribute, option index -> constraint idx (first remover wins). */
export interface Trace {
  values: (Map<number, number> | undefined)[]; // enum bit / boolean (1 = true, 0 = false) -> hard idx
  lo: (number | undefined)[];
  hi: (number | undefined)[];
}

export interface PropagationResult {
  ok: boolean;
  /** Hard constraint (index into cm.hard) that emptied a domain. */
  failedAt?: number;
  /** Attribute emptied, when known. */
  emptied?: number;
  revisions: number;
  truncated: boolean;
}

export function newTrace(n: number): Trace {
  const empty = () => Array.from({ length: n }, () => undefined);
  return { values: empty(), lo: empty(), hi: empty() };
}

export interface PropagateOptions {
  trace?: Trace;
  /** Constraints to start from (indices into cm.hard); default: all. */
  seed?: Iterable<number>;
  maxRevisionsFactor?: number;
}

export function propagate(cm: CompiledModel, env: Env, opts: PropagateOptions = {}): PropagationResult {
  const hard = cm.hard;
  const n = hard.length;
  const inQ = new Uint8Array(n);
  const queue: number[] = [];
  let head = 0;
  const push = (k: number) => {
    if (!inQ[k]) {
      inQ[k] = 1;
      queue.push(k);
    }
  };
  if (opts.seed) {
    const s = [...opts.seed].sort((a, b) => a - b);
    for (const k of s) push(k);
  } else for (let k = 0; k < n; k++) push(k);

  const maxRevisions = (opts.maxRevisionsFactor ?? 50) * Math.max(n, 1);
  let revisions = 0;
  const trace = opts.trace;

  while (head < queue.length) {
    if (revisions >= maxRevisions) return { ok: true, revisions, truncated: true };
    const k = queue[head++]!;
    inQ[k] = 0;
    revisions++;
    const c = hard[k]!;
    const before = c.vars.map((v) => env[v]!);
    const r = revise(c, env, cm);
    if (!r.ok) return { ok: false, failedAt: k, emptied: r.emptied, revisions, truncated: false };
    for (let j = 0; j < c.vars.length; j++) {
      const v = c.vars[j]!;
      const was = before[j]!;
      const now = env[v]!;
      if (was === now) continue;
      if (sameDomain(was, now)) {
        env[v] = was; // keep identity: equal value, no event
        continue;
      }
      if (trace) record(trace, v, was, now, k);
      for (const w of cm.watchers[v]!) if (w !== k) push(w);
    }
    if (queue.length > 4 * n && head > n) {
      queue.splice(0, head);
      head = 0;
    }
  }
  return { ok: true, revisions, truncated: false };
}

function revise(c: CConstraint, env: Env, cm: CompiledModel): { ok: boolean; emptied?: number } {
  const v0 = evalB(c.expr, env, cm);
  if (!v0.T) return { ok: false };
  if (!v0.F) return { ok: true }; // entailed: nothing to prune
  if (!narrowBool(c.expr, true, env, cm)) return { ok: false };
  for (const v of c.vars) if (isEmpty(env[v]!)) return { ok: false, emptied: v };
  // Value-support check on finite attributes ("shaving" + constructive disjunction):
  // fix the attribute to each value, narrow a copy, drop values that fail, and keep the
  // hull of the surviving copies for every other attribute. This catches correlations
  // between conjuncts and case splits (e.g. per-typology size limits) that plain
  // per-conjunct narrowing misses.
  for (const v of c.vars) {
    const d = env[v]!;
    let values: AV[];
    if (d.t === "e") {
      if (popcount(d.m) < 2) continue;
      values = bitsOf(d.m).map((b) => ({ t: "e", opts: d.opts, m: 1n << BigInt(b) }) as AV);
    } else if (d.t === "b" && d.T && d.F) values = [TRUE, FALSE];
    else continue;
    let acc: Env | null = null;
    for (const val of values) {
      const copy = supports(c, env, v, val, cm);
      if (!copy) continue;
      if (acc === null) acc = copy;
      else for (const u of c.vars) if (acc[u] !== copy[u]) acc[u] = hull(acc[u]!, copy[u]!);
    }
    if (acc === null) return { ok: false, emptied: v };
    for (const u of c.vars) env[u] = acc[u]!;
  }
  return { ok: true };
}

/** The environment narrowed under v = value, or null if the constraint cannot hold. */
function supports(c: CConstraint, env: Env, v: number, value: AV, cm: CompiledModel): Env | null {
  const copy = env.slice();
  copy[v] = value;
  const e = evalB(c.expr, copy, cm);
  if (!e.T) return null;
  if (!e.F) return copy;
  return narrowBool(c.expr, true, copy, cm) ? copy : null;
}

function valueTrace(trace: Trace, v: number): Map<number, number> {
  let m = trace.values[v];
  if (!m) {
    m = new Map();
    trace.values[v] = m;
  }
  return m;
}

function record(trace: Trace, v: number, was: AV, now: AV, k: number) {
  if (was.t === "e" && now.t === "e") {
    const gone = was.m & ~now.m;
    if (!gone) return;
    const m = valueTrace(trace, v);
    for (const b of bitsOf(gone)) if (!m.has(b)) m.set(b, k);
  } else if (was.t === "b" && now.t === "b") {
    const m = valueTrace(trace, v);
    if (was.T && !now.T && !m.has(1)) m.set(1, k);
    if (was.F && !now.F && !m.has(0)) m.set(0, k);
  } else if (was.t === "m" && now.t === "m") {
    const gone = was.may & ~now.may;
    const m = valueTrace(trace, v);
    for (const b of bitsOf(gone)) if (!m.has(b)) m.set(b, k);
  } else if (was.t === "n" && now.t === "n") {
    if (now.lo > was.lo) trace.lo[v] = k;
    if (now.hi < was.hi) trace.hi[v] = k;
  }
}

/**
 * Lookahead (singleton consistency on finite attributes, bounded passes): for each open
 * enum/boolean attribute, try every value with full propagation; drop values that fail and
 * keep the hull of the surviving states for all attributes. Catches dead ends that need
 * several constraints together (e.g. a size that excludes one product family, whose alternative
 * then implies another limit), which per-constraint consistency cannot see.
 */
export function lookahead(
  cm: CompiledModel,
  env: Env,
  opts: { trace?: Trace; passes?: number } = {},
): PropagationResult {
  let revisions = 0;
  let truncated = false;
  const passes = opts.passes ?? 1;
  for (let pass = 0; pass < passes; pass++) {
    let changed = false;
    for (let v = 0; v < env.length; v++) {
      const d = env[v]!;
      let values: AV[];
      if (d.t === "e") {
        if (popcount(d.m) < 2) continue;
        values = bitsOf(d.m).map((b) => ({ t: "e", opts: d.opts, m: 1n << BigInt(b) }) as AV);
      } else if (d.t === "b" && d.T && d.F) values = [TRUE, FALSE];
      else continue;
      let acc: Env | null = null;
      const failedBy: [AV, number][] = [];
      for (const val of values) {
        const copy = env.slice();
        copy[v] = val;
        const r = propagate(cm, copy, { seed: cm.watchers[v]! });
        revisions += r.revisions;
        truncated ||= r.truncated;
        if (!r.ok) {
          failedBy.push([val, r.failedAt ?? -1]);
          continue;
        }
        if (acc === null) acc = copy;
        else for (let u = 0; u < env.length; u++) if (acc[u] !== copy[u]) acc[u] = hull(acc[u]!, copy[u]!);
      }
      if (acc === null) return { ok: false, failedAt: failedBy[0]?.[1], emptied: v, revisions, truncated };
      for (let u = 0; u < env.length; u++) {
        const was = env[u]!;
        const now = acc[u]!;
        if (was === now || sameDomain(was, now)) continue;
        if (opts.trace) {
          if (u === v) {
            for (const [val, k] of failedBy) record(opts.trace, u, was, removeValue(was, val), k);
          } else lookaheadRecord(opts.trace, u, was, now);
        }
        env[u] = now;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return { ok: true, revisions, truncated };
}

function removeValue(d: AV, val: AV): AV {
  if (d.t === "e" && val.t === "e") return { ...d, m: d.m & ~val.m };
  if (d.t === "b" && val.t === "b") return { t: "b", T: d.T && !val.T, F: d.F && !val.F };
  return d;
}

/** Narrowing found by lookahead on another attribute: reason recorded as -1 ("lookahead"). */
function lookaheadRecord(trace: Trace, v: number, was: AV, now: AV) {
  record(trace, v, was, now, -1);
}
