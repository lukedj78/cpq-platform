import type { Expr } from "@cpq-platform/engine";

const OPS: Record<string, string> = { "==": "=", "!=": "≠", "<": "<", "<=": "≤", ">": ">", ">=": "≥" };
const PRECEDENCE: Record<string, number> = { implies: 1, or: 2, and: 3, not: 4, cmp: 5, in: 5, has: 5, arith: 6 };

/**
 * An expression as a modeler reads it (wireframe D26): `larghezza > 4500`, `manto ∈ {acciaio, pvc}`,
 * numbers in the locale's digits. Pure: the same expression and locale give the same text.
 */
export function exprText(e: Expr, locale: string): string {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 6 });
  const go = (x: Expr, parent = 0): string => {
    const own = PRECEDENCE[x.k] ?? 9;
    const wrap = (s: string) => (own < parent ? `(${s})` : s);
    switch (x.k) {
      case "lit":
        return typeof x.v === "number" ? number.format(x.v) : typeof x.v === "boolean" ? String(x.v) : `"${x.v}"`;
      case "ref":
        return x.id;
      case "not":
        return wrap(`¬${go(x.a, own + 1)}`);
      case "and":
        return wrap(x.xs.map((y) => go(y, own + 1)).join(" ∧ "));
      case "or":
        return wrap(x.xs.map((y) => go(y, own + 1)).join(" ∨ "));
      case "implies":
        return wrap(`${go(x.a, own + 1)} ⇒ ${go(x.b, own)}`);
      case "cmp": {
        const b = x.b.k === "lit" && typeof x.b.v === "string" ? x.b.v : go(x.b, own + 1);
        return wrap(`${go(x.a, own + 1)} ${OPS[x.op] ?? x.op} ${b}`);
      }
      case "in":
        return wrap(`${go(x.a, own + 1)} ∈ {${x.vs.join(", ")}}`);
      case "has":
        return wrap(`${x.v} ∈ ${go(x.a, own + 1)}`);
      case "sum":
        return x.w ? `sum(${go(x.a)})` : `count(${go(x.a)})`;
      case "arith":
        return wrap(`${go(x.a, own)} ${x.op === "*" ? "×" : x.op === "/" ? "÷" : x.op} ${go(x.b, own + 1)}`);
      case "fn":
        return `${x.f}(${x.xs.map((y) => go(y)).join(", ")})`;
      case "if":
        return `if(${go(x.c)}, ${go(x.t)}, ${go(x.e)})`;
      case "lookup":
        return `${x.table}.${x.column}[${x.keys.map((y) => go(y)).join(", ")}]`;
    }
  };
  return go(e);
}
