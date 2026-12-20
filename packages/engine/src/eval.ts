/**
 * Abstract (three-valued / interval) evaluation of compiled expressions over domains.
 * Sound over-approximation: if the result says "cannot be true", no assignment inside
 * the domains makes it true. With singleton domains it is ordinary concrete evaluation.
 */
import type { CExpr, CompiledModel } from "./compile.ts";
import { type AV, type B, BOTH, bool, FALSE, hull, type N, num, TRUE } from "./domain.ts";

type Lookup = Extract<CExpr, { k: "lookup" }>;

export type Env = AV[];

const mulB = (a: number, b: number) => (a === 0 || b === 0 ? 0 : a * b); // 0 × ∞ = 0 for bounds

/** Rounds half away from zero, the same on every platform: round(2.5) = 3, round(-2.5) = -3. */
export function roundHalfUp(x: number): number {
  return Math.sign(x) * Math.floor(Math.abs(x) + 0.5);
}

export function iMul(a: N, b: N): N {
  const p = [mulB(a.lo, b.lo), mulB(a.lo, b.hi), mulB(a.hi, b.lo), mulB(a.hi, b.hi)];
  return num(Math.min(...p), Math.max(...p), a.int && b.int);
}

/** a / b; if b may be zero the result is unbounded. */
export function iDiv(a: N, b: N): N {
  if (b.lo <= 0 && b.hi >= 0) return num(-Infinity, Infinity, false);
  const inv = num(1 / b.hi, 1 / b.lo, false);
  return iMul({ ...a, int: false }, inv);
}

export function evalAV(c: CExpr, env: Env, cm: CompiledModel): AV {
  switch (c.k) {
    case "lit":
      return c.v;
    case "attr":
      return env[c.i]!;
    case "formula":
      return evalAV(cm.formulas[c.i]!.expr, env, cm);
    case "not": {
      const a = evalB(c.a, env, cm);
      return bool(a.F, a.T);
    }
    case "and": {
      let T = true;
      let F = false;
      for (const x of c.xs) {
        const v = evalB(x, env, cm);
        T &&= v.T;
        F ||= v.F;
        if (!T && F) return FALSE;
      }
      return bool(T, F);
    }
    case "or": {
      let T = false;
      let F = true;
      for (const x of c.xs) {
        const v = evalB(x, env, cm);
        T ||= v.T;
        F &&= v.F;
        if (T && !F) return TRUE;
      }
      return bool(T, F);
    }
    case "implies": {
      const a = evalB(c.a, env, cm);
      if (!a.T) return a.F ? TRUE : bool(false, false);
      const b = evalB(c.b, env, cm);
      return bool(a.F || b.T, a.T && b.F);
    }
    case "in": {
      const d = env[c.i]!;
      if (d.t !== "e") throw new Error("in on non-enum");
      return bool((d.m & c.m) !== 0n, (d.m & ~c.m) !== 0n);
    }
    case "has": {
      const d = env[c.i]!;
      if (d.t !== "m") throw new Error("has on non-set");
      return bool((d.may & c.bit) !== 0n, (d.must & c.bit) === 0n);
    }
    case "sum": {
      const d = env[c.i]!;
      if (d.t !== "m") throw new Error("sum on non-set");
      return setSum(c.w, d.must, d.may);
    }
    case "streq": {
      const d = env[c.i]!;
      if (d.t !== "s") throw new Error("streq on non-string");
      return d.v === null ? BOTH : d.v === c.v ? TRUE : FALSE;
    }
    case "cmp": {
      const a = evalN(c.a, env, cm);
      const b = evalN(c.b, env, cm);
      if (a.lo > a.hi || b.lo > b.hi) return bool(false, false);
      switch (c.op) {
        case "<":
          return bool(a.lo < b.hi, a.hi >= b.lo);
        case "<=":
          return bool(a.lo <= b.hi, a.hi > b.lo);
        case ">":
          return bool(a.hi > b.lo, a.lo <= b.hi);
        case ">=":
          return bool(a.hi >= b.lo, a.lo < b.hi);
        case "==": {
          const overlap = a.lo <= b.hi && b.lo <= a.hi;
          const bothPoint = a.lo === a.hi && b.lo === b.hi;
          return bool(overlap, !(bothPoint && a.lo === b.lo));
        }
        case "!=": {
          const overlap = a.lo <= b.hi && b.lo <= a.hi;
          const bothPoint = a.lo === a.hi && b.lo === b.hi;
          return bool(!(bothPoint && a.lo === b.lo), overlap);
        }
      }
      break;
    }
    case "arith": {
      const a = evalN(c.a, env, cm);
      const b = evalN(c.b, env, cm);
      switch (c.op) {
        case "+":
          return num(a.lo + b.lo, a.hi + b.hi, a.int && b.int);
        case "-":
          return num(a.lo - b.hi, a.hi - b.lo, a.int && b.int);
        case "*":
          return iMul(a, b);
        case "/":
          return iDiv(a, b);
      }
      break;
    }
    case "fn": {
      const xs = c.xs.map((x) => evalN(x, env, cm));
      const x0 = xs[0]!;
      switch (c.f) {
        case "min":
          return num(
            Math.min(...xs.map((x) => x.lo)),
            Math.min(...xs.map((x) => x.hi)),
            xs.every((x) => x.int),
          );
        case "max":
          return num(
            Math.max(...xs.map((x) => x.lo)),
            Math.max(...xs.map((x) => x.hi)),
            xs.every((x) => x.int),
          );
        case "ceil":
          return num(Math.ceil(x0.lo), Math.ceil(x0.hi), true);
        case "floor":
          return num(Math.floor(x0.lo), Math.floor(x0.hi), true);
        case "abs":
          if (x0.lo >= 0) return x0;
          if (x0.hi <= 0) return num(-x0.hi, -x0.lo, x0.int);
          return num(0, Math.max(-x0.lo, x0.hi), x0.int);
        case "round":
          return num(roundHalfUp(x0.lo), roundHalfUp(x0.hi), true);
        case "ceilTo":
        case "floorTo": {
          const s = xs[1]!.lo;
          const f = c.f === "ceilTo" ? Math.ceil : Math.floor;
          return num(f(x0.lo / s) * s, f(x0.hi / s) * s, Number.isInteger(s));
        }
        case "clamp": {
          const [lo, hi] = [xs[1]!, xs[2]!];
          return num(
            Math.min(Math.max(x0.lo, lo.lo), hi.lo),
            Math.min(Math.max(x0.hi, lo.hi), hi.hi),
            xs.every((x) => x.int),
          );
        }
      }
      break;
    }
    case "if": {
      const k = evalB(c.c, env, cm);
      if (k.T && !k.F) return evalAV(c.t, env, cm);
      if (k.F && !k.T) return evalAV(c.e, env, cm);
      return hull(evalAV(c.t, env, cm), evalAV(c.e, env, cm));
    }
    case "lookup":
      return lookupValue(c, lookupRows(c, env, cm), cm);
  }
  throw new Error(`unreachable ${c.k}`);
}

export function evalB(c: CExpr, env: Env, cm: CompiledModel): B {
  const v = evalAV(c, env, cm);
  if (v.t !== "b") throw new Error(`expected boolean, got ${v.t}`);
  return v;
}

export function evalN(c: CExpr, env: Env, cm: CompiledModel): N {
  const v = evalAV(c, env, cm);
  if (v.t !== "n") throw new Error(`expected number, got ${v.t}`);
  return v;
}

/** Range of the weighted sum when the options in `must` are chosen and those in `may` still can be. */
export function setSum(w: readonly number[], must: bigint, may: bigint): N {
  let lo = 0;
  let hi = 0;
  let int = true;
  for (let k = 0; k < w.length; k++) {
    const bit = 1n << BigInt(k);
    const x = w[k]!;
    int &&= Number.isInteger(x);
    if ((must & bit) !== 0n) {
      lo += x;
      hi += x;
    } else if ((may & bit) !== 0n) {
      if (x < 0) lo += x;
      else hi += x;
    }
  }
  return num(lo, hi, int);
}

/** Indices of the table rows the keys may still match, in table order. */
export function lookupRows(c: Lookup, env: Env, cm: CompiledModel): number[] {
  const t = cm.tables[c.t]!;
  const ks = c.keys.map((k) => (k.k === "enum" ? env[k.i]! : evalN(k.c, env, cm)));
  const out: number[] = [];
  rows: for (let r = 0; r < t.rows.length; r++) {
    const row = t.rows[r]!;
    for (let n = 0; n < c.keys.length; n++) {
      const key = c.keys[n]!;
      const d = ks[n]!;
      if (key.k === "enum") {
        if (d.t !== "e" || (d.m & key.bits[r]!) === 0n) continue rows;
        continue;
      }
      if (d.t !== "n" || !(d.lo <= d.hi)) continue rows;
      const lo = row.lo[n]!;
      if (d.hi < lo || (row.loOpen[n] && d.hi === lo) || d.lo > row.hi[n]!) continue rows;
    }
    out.push(r);
  }
  return out;
}

/** Hull of a column over the given rows; no rows = no value (an empty interval). */
export function lookupValue(c: Lookup, rows: readonly number[], cm: CompiledModel): N {
  const t = cm.tables[c.t]!;
  let lo = Infinity;
  let hi = -Infinity;
  let int = true;
  for (const r of rows) {
    const v = t.rows[r]!.values[c.col]!;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
    int &&= Number.isInteger(v);
  }
  return num(lo, hi, int);
}
