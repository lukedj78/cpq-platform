/**
 * Typed expression AST (ADR 0008). Plain JSON, interpreted by pure code:
 * no eval, no new Function. Constraint, Rule and Formula are built on top of it.
 */
export type CmpOp = "==" | "!=" | "<" | "<=" | ">" | ">=";
export type ArithOp = "+" | "-" | "*" | "/";
export type FnName = "min" | "max" | "ceil" | "floor" | "abs" | "round" | "ceilTo" | "floorTo" | "clamp";

export type Expr =
  | { k: "lit"; v: boolean | number | string }
  | { k: "ref"; id: string } // attribute or formula
  | { k: "not"; a: Expr }
  | { k: "and"; xs: Expr[] }
  | { k: "or"; xs: Expr[] }
  | { k: "implies"; a: Expr; b: Expr }
  | { k: "cmp"; op: CmpOp; a: Expr; b: Expr }
  | { k: "in"; a: Expr; vs: string[] } // enum membership
  | { k: "has"; a: Expr; v: string } // multiEnum contains
  | { k: "sum"; a: Expr; w?: Record<string, number> } // multiEnum: chosen options counted, or weighted
  | { k: "arith"; op: ArithOp; a: Expr; b: Expr }
  | { k: "fn"; f: FnName; xs: Expr[] }
  | { k: "if"; c: Expr; t: Expr; e: Expr }
  | { k: "lookup"; table: string; column: string; keys: Expr[] }; // value of a data table column

/** Small builders so models stay readable. They produce plain JSON. */
export const E = {
  lit: (v: boolean | number | string): Expr => ({ k: "lit", v }),
  ref: (id: string): Expr => ({ k: "ref", id }),
  not: (a: Expr): Expr => ({ k: "not", a }),
  and: (...xs: Expr[]): Expr => ({ k: "and", xs }),
  or: (...xs: Expr[]): Expr => ({ k: "or", xs }),
  implies: (a: Expr, b: Expr): Expr => ({ k: "implies", a, b }),
  cmp: (op: CmpOp, a: Expr | string | number, b: Expr | string | number): Expr => ({
    k: "cmp",
    op,
    a: toExpr(a),
    b: toExpr(b),
  }),
  eq: (id: string, v: string | number | boolean): Expr => ({ k: "cmp", op: "==", a: E.ref(id), b: E.lit(v) }),
  in: (id: string, ...vs: string[]): Expr => ({ k: "in", a: E.ref(id), vs }),
  has: (id: string, v: string): Expr => ({ k: "has", a: E.ref(id), v }),
  /** How many options of a multiEnum are chosen (cardinality). */
  count: (id: string): Expr => ({ k: "sum", a: E.ref(id) }),
  /** Sum of the weights of the chosen options: a resource they consume (load, power, space). Missing weight = 0. */
  sum: (id: string, w: Record<string, number>): Expr => ({ k: "sum", a: E.ref(id), w }),
  add: (a: Expr | string | number, b: Expr | string | number): Expr => ({
    k: "arith",
    op: "+",
    a: toExpr(a),
    b: toExpr(b),
  }),
  sub: (a: Expr | string | number, b: Expr | string | number): Expr => ({
    k: "arith",
    op: "-",
    a: toExpr(a),
    b: toExpr(b),
  }),
  mul: (a: Expr | string | number, b: Expr | string | number): Expr => ({
    k: "arith",
    op: "*",
    a: toExpr(a),
    b: toExpr(b),
  }),
  div: (a: Expr | string | number, b: Expr | string | number): Expr => ({
    k: "arith",
    op: "/",
    a: toExpr(a),
    b: toExpr(b),
  }),
  fn: (f: FnName, ...xs: (Expr | string | number)[]): Expr => ({ k: "fn", f, xs: xs.map(toExpr) }),
  if: (c: Expr, t: Expr | string | number, e: Expr | string | number): Expr => ({
    k: "if",
    c,
    t: toExpr(t),
    e: toExpr(e),
  }),
  /** `column` of the row of data table `table` matched by `keys` (one per key column, in order). */
  lookup: (table: string, column: string, ...keys: (Expr | string | number)[]): Expr => ({
    k: "lookup",
    table,
    column,
    keys: keys.map(toExpr),
  }),
};

/** A bare string is an attribute/formula reference, a number is a literal. */
function toExpr(x: Expr | string | number): Expr {
  if (typeof x === "string") return { k: "ref", id: x };
  if (typeof x === "number") return { k: "lit", v: x };
  return x;
}

export function refsOf(e: Expr, out: Set<string> = new Set()): Set<string> {
  switch (e.k) {
    case "lit":
      break;
    case "ref":
      out.add(e.id);
      break;
    case "not":
      refsOf(e.a, out);
      break;
    case "and":
    case "or":
    case "fn":
      for (const x of e.xs) refsOf(x, out);
      break;
    case "implies":
    case "cmp":
    case "arith":
      refsOf(e.a, out);
      refsOf(e.b, out);
      break;
    case "in":
    case "has":
    case "sum":
      refsOf(e.a, out);
      break;
    case "if":
      refsOf(e.c, out);
      refsOf(e.t, out);
      refsOf(e.e, out);
      break;
    case "lookup":
      for (const x of e.keys) refsOf(x, out);
      break;
  }
  return out;
}
