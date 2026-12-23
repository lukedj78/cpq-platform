import type { Expr } from "@cpq-platform/engine";

const OPS: Record<string, string> = { "==": "=", "!=": "≠", "<": "<", "<=": "≤", ">": ">", ">=": "≥" };
const PRECEDENCE: Record<string, number> = { implies: 1, or: 2, and: 3, not: 4, cmp: 5, in: 5, has: 5, arith: 6 };

/** The model's own names for its ids, and the words that join them (the visual editor's nodes, wireframe D3). */
export interface ExprWords {
  name: (id: string) => string;
  /** The name of an option, or of yes and no, of the attribute it is compared with. */
  value: (attribute: string, value: string | boolean) => string;
  and: string;
  or: string;
  not: string;
}

/**
 * An expression as a modeler reads it (wireframe D26): `larghezza > 4500`, `manto ∈ {acciaio, pvc}`,
 * numbers in the locale's digits; with `words`, `Larghezza > 4500 e Manto = Acciaio`. Pure: the same
 * expression, locale and words give the same text.
 */
export function exprText(e: Expr, locale: string, words?: ExprWords): string {
  const name = (id: string) => words?.name(id) ?? id;
  const value = (of: Expr, v: string | boolean) => (words && of.k === "ref" ? words.value(of.id, v) : String(v));
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 6, useGrouping: "always" });
  const go = (x: Expr, parent = 0): string => {
    const own = PRECEDENCE[x.k] ?? 9;
    const wrap = (s: string) => (own < parent ? `(${s})` : s);
    switch (x.k) {
      case "lit":
        return typeof x.v === "number" ? number.format(x.v) : typeof x.v === "boolean" ? String(x.v) : `"${x.v}"`;
      case "ref":
        return name(x.id);
      case "not":
        // «Tipologia ≠ Fisso», not «non Tipologia = Fisso».
        if (words && x.a.k === "in") {
          const { a, vs } = x.a;
          return wrap(`${go(a, own + 1)} ≠ ${vs.map((v) => value(a, v)).join(", ")}`);
        }
        if (words && x.a.k === "cmp" && x.a.op === "==") return go({ ...x.a, op: "!=" }, parent);
        return wrap(`${words ? `${words.not} ` : "¬"}${go(x.a, own + 1)}`);
      case "and":
        return wrap(x.xs.map((y) => go(y, own + 1)).join(words ? ` ${words.and} ` : " ∧ "));
      case "or":
        return wrap(x.xs.map((y) => go(y, own + 1)).join(words ? ` ${words.or} ` : " ∨ "));
      case "implies":
        return wrap(`${go(x.a, own + 1)} ⇒ ${go(x.b, own)}`);
      case "cmp": {
        const b =
          x.b.k === "lit" && (typeof x.b.v === "string" || (words && typeof x.b.v === "boolean"))
            ? value(x.a, x.b.v as string | boolean)
            : go(x.b, own + 1);
        return wrap(`${go(x.a, own + 1)} ${OPS[x.op] ?? x.op} ${b}`);
      }
      case "in":
        if (words) return wrap(`${go(x.a, own + 1)} = ${x.vs.map((v) => value(x.a, v)).join(` ${words.or} `) || "…"}`);
        return wrap(`${go(x.a, own + 1)} ∈ {${x.vs.join(", ")}}`);
      case "has":
        return wrap(`${value(x.a, x.v)} ∈ ${go(x.a, own + 1)}`);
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
