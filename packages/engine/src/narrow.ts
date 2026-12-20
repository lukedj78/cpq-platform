/**
 * Narrowing (HC4-style revise): given that an expression must evaluate to `want`,
 * shrink the attribute domains in `env` (in place) without losing any solution.
 * Disjunctions use constructive disjunction (narrow each branch, keep the hull).
 * Returns false when the requirement is impossible (some domain would become empty).
 */
import type { CExpr, CompiledModel } from "./compile.ts";
import { type AV, bool, hull, intRound, type N, num } from "./domain.ts";
import { type Env, evalAV, evalB, evalN, iDiv, iMul, lookupRows, setSum } from "./eval.ts";

export function narrowBool(c: CExpr, want: boolean, env: Env, cm: CompiledModel): boolean {
  switch (c.k) {
    case "lit":
      return c.v.t === "b" && (want ? c.v.T : c.v.F);
    case "attr": {
      const d = env[c.i]!;
      if (d.t !== "b") return false;
      if (want ? !d.T : !d.F) return false;
      if (d.T && d.F) env[c.i] = bool(want, !want);
      return true;
    }
    case "not":
      return narrowBool(c.a, !want, env, cm);
    case "and":
      if (want) {
        for (const x of c.xs) if (!narrowBool(x, true, env, cm)) return false;
        return true;
      }
      return disjunction(
        c.xs.map((x) => [x, false] as const),
        env,
        cm,
      );
    case "or":
      if (!want) {
        for (const x of c.xs) if (!narrowBool(x, false, env, cm)) return false;
        return true;
      }
      return disjunction(
        c.xs.map((x) => [x, true] as const),
        env,
        cm,
      );
    case "implies":
      if (!want) return narrowBool(c.a, true, env, cm) && narrowBool(c.b, false, env, cm);
      return disjunction(
        [
          [c.a, false],
          [c.b, true],
        ],
        env,
        cm,
      );
    case "in": {
      const d = env[c.i]!;
      if (d.t !== "e") return false;
      const m = want ? d.m & c.m : d.m & ~c.m;
      if (m === 0n) return false;
      if (m !== d.m) env[c.i] = { t: "e", opts: d.opts, m };
      return true;
    }
    case "has": {
      const d = env[c.i]!;
      if (d.t !== "m") return false;
      if (want) {
        if ((d.may & c.bit) === 0n) return false;
        if ((d.must & c.bit) === 0n) env[c.i] = { ...d, must: d.must | c.bit };
      } else {
        if ((d.must & c.bit) !== 0n) return false;
        if ((d.may & c.bit) !== 0n) env[c.i] = { ...d, may: d.may & ~c.bit };
      }
      return true;
    }
    case "cmp": {
      const op = want ? c.op : negate(c.op);
      return narrowCmp(op, c.a, c.b, env, cm);
    }
    default: {
      // formula/if/streq etc.: check only
      const v = evalB(c, env, cm);
      return want ? v.T : v.F;
    }
  }
}

function negate(op: "==" | "!=" | "<" | "<=" | ">" | ">="): "==" | "!=" | "<" | "<=" | ">" | ">=" {
  switch (op) {
    case "==":
      return "!=";
    case "!=":
      return "==";
    case "<":
      return ">=";
    case "<=":
      return ">";
    case ">":
      return "<=";
    case ">=":
      return "<";
  }
}

/** At least one of the (expr, want) pairs holds. */
function disjunction(branches: readonly (readonly [CExpr, boolean])[], env: Env, cm: CompiledModel): boolean {
  // Cheap filter first: drop branches that cannot hold; stop if one surely holds.
  const live: (readonly [CExpr, boolean])[] = [];
  for (const br of branches) {
    const v = evalB(br[0], env, cm);
    const can = br[1] ? v.T : v.F;
    const must = br[1] ? !v.F : !v.T;
    if (must && can) return true;
    if (can) live.push(br);
  }
  if (live.length === 0) return false;
  if (live.length === 1) return narrowBool(live[0]![0], live[0]![1], env, cm);
  let acc: Env | null = null;
  for (const [x, w] of live) {
    const copy = env.slice();
    if (!narrowBool(x, w, copy, cm)) continue;
    if (acc === null) acc = copy;
    else for (let i = 0; i < acc.length; i++) if (acc[i] !== copy[i]) acc[i] = hull(acc[i]!, copy[i]!);
  }
  if (acc === null) return false;
  for (let i = 0; i < env.length; i++) env[i] = acc[i]!;
  return true;
}

function narrowCmp(
  op: "==" | "!=" | "<" | "<=" | ">" | ">=",
  a: CExpr,
  b: CExpr,
  env: Env,
  cm: CompiledModel,
): boolean {
  const A = evalN(a, env, cm);
  const B = evalN(b, env, cm);
  const ints = A.int && B.int;
  switch (op) {
    case "<=":
      return narrowNum(a, -Infinity, B.hi, env, cm) && narrowNum(b, evalN(a, env, cm).lo, Infinity, env, cm);
    case "<": {
      const d = ints ? 1 : 0; // strict on reals is relaxed to <= (sound)
      return narrowNum(a, -Infinity, B.hi - d, env, cm) && narrowNum(b, evalN(a, env, cm).lo + d, Infinity, env, cm);
    }
    case ">=":
      return narrowCmp("<=", b, a, env, cm);
    case ">":
      return narrowCmp("<", b, a, env, cm);
    case "==":
      return narrowNum(a, B.lo, B.hi, env, cm) && narrowNum(b, evalN(a, env, cm).lo, evalN(a, env, cm).hi, env, cm);
    case "!=": {
      // Only bound shaving when one side is a point on the other's bound.
      if (B.lo === B.hi) {
        if (A.lo === A.hi) return A.lo !== B.lo;
        if (ints && A.lo === B.lo) return narrowNum(a, A.lo + 1, Infinity, env, cm);
        if (ints && A.hi === B.lo) return narrowNum(a, -Infinity, A.hi - 1, env, cm);
      } else if (A.lo === A.hi) return narrowCmp("!=", b, a, env, cm);
      return true;
    }
  }
}

/** Require evaluation of c to lie in [lo, hi]; shrink the domains it depends on. */
export function narrowNum(c: CExpr, lo: number, hi: number, env: Env, cm: CompiledModel): boolean {
  if (lo > hi) return false;
  switch (c.k) {
    case "lit": {
      const v = c.v as N;
      return v.lo <= hi && v.hi >= lo;
    }
    case "attr": {
      const d = env[c.i]! as N;
      let nlo = Math.max(d.lo, lo);
      let nhi = Math.min(d.hi, hi);
      if (d.int) [nlo, nhi] = intRound(nlo, nhi);
      if (nlo > nhi) return false;
      if (nlo !== d.lo || nhi !== d.hi) env[c.i] = num(nlo, nhi, d.int);
      return true;
    }
    case "formula":
      return narrowNum(cm.formulas[c.i]!.expr, lo, hi, env, cm);
    case "arith": {
      const A = evalN(c.a, env, cm);
      const B = evalN(c.b, env, cm);
      const R = arith(c.op, A, B);
      if (R.lo > hi || R.hi < lo) return false;
      if (R.lo >= lo && R.hi <= hi) return true; // already inside: nothing to learn
      switch (c.op) {
        case "+": {
          if (!narrowNum(c.a, lo - B.hi, hi - B.lo, env, cm)) return false;
          const A2 = evalN(c.a, env, cm);
          return narrowNum(c.b, lo - A2.hi, hi - A2.lo, env, cm);
        }
        case "-": {
          if (!narrowNum(c.a, lo + B.lo, hi + B.hi, env, cm)) return false;
          const A2 = evalN(c.a, env, cm);
          return narrowNum(c.b, A2.lo - hi, A2.hi - lo, env, cm);
        }
        case "*": {
          const T = num(lo, hi, false);
          if (B.lo > 0 || B.hi < 0) {
            const q = iDiv(T, B);
            if (!narrowNum(c.a, q.lo, q.hi, env, cm)) return false;
          }
          const A2 = evalN(c.a, env, cm);
          if (A2.lo > 0 || A2.hi < 0) {
            const q = iDiv(T, A2);
            if (!narrowNum(c.b, q.lo, q.hi, env, cm)) return false;
          }
          return true;
        }
        case "/": {
          // a / b in T  =>  a in T * b (b nonzero)
          if (B.lo > 0 || B.hi < 0) {
            const p = iMul(num(lo, hi, false), B);
            return narrowNum(c.a, p.lo, p.hi, env, cm);
          }
          return true;
        }
      }
      return true;
    }
    case "fn": {
      const v = evalN(c, env, cm);
      if (v.lo > hi || v.hi < lo) return false;
      switch (c.f) {
        case "ceil":
          return narrowNum(c.xs[0]!, lo - 1 + Number.EPSILON, hi, env, cm);
        case "floor":
          return narrowNum(c.xs[0]!, lo, hi + 1 - Number.EPSILON, env, cm);
        case "min":
          for (const x of c.xs) if (!narrowNum(x, lo, Infinity, env, cm)) return false;
          return true;
        case "max":
          for (const x of c.xs) if (!narrowNum(x, -Infinity, hi, env, cm)) return false;
          return true;
        case "round":
          return narrowNum(c.xs[0]!, lo - 0.5, hi + 0.5, env, cm);
        case "ceilTo":
          return narrowNum(c.xs[0]!, lo - evalN(c.xs[1]!, env, cm).lo, hi, env, cm);
        case "floorTo":
          return narrowNum(c.xs[0]!, lo, hi + evalN(c.xs[1]!, env, cm).lo, env, cm);
        case "abs":
        case "clamp":
          return true;
      }
      return true;
    }
    case "if": {
      const k = evalB(c.c, env, cm);
      if (k.T && !k.F) return narrowNum(c.t, lo, hi, env, cm);
      if (k.F && !k.T) return narrowNum(c.e, lo, hi, env, cm);
      const e1 = env.slice();
      const ok1 = narrowBool(c.c, true, e1, cm) && narrowNum(c.t, lo, hi, e1, cm);
      const e2 = env.slice();
      const ok2 = narrowBool(c.c, false, e2, cm) && narrowNum(c.e, lo, hi, e2, cm);
      if (!ok1 && !ok2) return false;
      const src = ok1 && ok2 ? null : ok1 ? e1 : e2;
      for (let i = 0; i < env.length; i++) env[i] = src ? src[i]! : e1[i] === e2[i] ? e1[i]! : hull(e1[i]!, e2[i]!);
      return true;
    }
    case "sum": {
      // An open option whose weight would push the sum out of [lo, hi] is decided: left out if
      // choosing it overshoots, chosen if leaving it out cannot reach the range.
      const d = env[c.i]!;
      if (d.t !== "m") return false;
      let { must, may } = d;
      for (let pass = 0; pass < 2; pass++) {
        const s = setSum(c.w, must, may);
        if (s.lo > hi || s.hi < lo) return false;
        for (let k = 0; k < c.w.length; k++) {
          const bit = 1n << BigInt(k);
          if ((must & bit) !== 0n || (may & bit) === 0n) continue;
          const x = c.w[k]!;
          const cur = setSum(c.w, must, may);
          // with it: [cur.lo + max(x,0), cur.hi + min(x,0)]; without it: [cur.lo - min(x,0), cur.hi - max(x,0)]
          const withLo = cur.lo + Math.max(x, 0);
          const withHi = cur.hi + Math.min(x, 0);
          const outLo = cur.lo - Math.min(x, 0);
          const outHi = cur.hi - Math.max(x, 0);
          const canWith = withLo <= hi && withHi >= lo;
          const canOut = outLo <= hi && outHi >= lo;
          if (!canWith && !canOut) return false;
          if (!canWith) may &= ~bit;
          else if (!canOut) must |= bit;
        }
      }
      if (must !== d.must || may !== d.may) env[c.i] = { ...d, must, may };
      return true;
    }
    case "lookup": {
      // Keep only the rows whose value lies in [lo, hi], then shrink each key to those rows.
      const t = cm.tables[c.t]!;
      const rows = lookupRows(c, env, cm).filter((r) => {
        const v = t.rows[r]!.values[c.col]!;
        return v >= lo && v <= hi;
      });
      if (rows.length === 0) return false;
      for (let n = 0; n < c.keys.length; n++) {
        const key = c.keys[n]!;
        if (key.k === "enum") {
          const d = env[key.i]!;
          if (d.t !== "e") return false;
          let mask = 0n;
          for (const r of rows) mask |= key.bits[r]!;
          const m = d.m & mask;
          if (m === 0n) return false;
          if (m !== d.m) env[key.i] = { t: "e", opts: d.opts, m };
          continue;
        }
        const int = evalN(key.c, env, cm).int;
        let klo = Infinity;
        let khi = -Infinity;
        for (const r of rows) {
          const row = t.rows[r]!;
          // An open lower end (upTo) is exclusive: for integers that is the next integer.
          const rlo = row.loOpen[n] && int ? Math.floor(row.lo[n]!) + 1 : row.lo[n]!;
          klo = Math.min(klo, rlo);
          khi = Math.max(khi, row.hi[n]!);
        }
        if (!narrowNum(key.c, klo, khi, env, cm)) return false;
      }
      return true;
    }
    default: {
      const v = evalAV(c, env, cm) as AV;
      return v.t === "n" && v.lo <= hi && v.hi >= lo;
    }
  }
}

function arith(op: "+" | "-" | "*" | "/", A: N, B: N): N {
  switch (op) {
    case "+":
      return num(A.lo + B.lo, A.hi + B.hi, A.int && B.int);
    case "-":
      return num(A.lo - B.hi, A.hi - B.lo, A.int && B.int);
    case "*":
      return iMul(A, B);
    case "/":
      return iDiv(A, B);
  }
}
