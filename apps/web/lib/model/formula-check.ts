/**
 * What is wrong with a formula, or a condition, while it is being typed (wireframe D7), said by the part it is about. The engine
 * decides whether each part holds (`checkExpression`); this only finds the smallest one it refuses, and why.
 */
import {
  type CompiledModel,
  checkExpression,
  compile,
  type DraftDocument,
  type Expr,
  parseExpression,
  refsOf,
  type SyntaxProblem,
} from "@cpq-platform/engine";

type Model = DraftDocument["model"];

export type FormulaProblemCode =
  | SyntaxProblem
  | "unknown_name"
  | "itself"
  | "unknown_option"
  | "unknown_table"
  | "unknown_column"
  | "key_count"
  | "needs_choice"
  | "needs_number"
  | "needs_yes_no"
  | "compare"
  | "branches"
  | "step"
  | "not_a_number"
  | "not_a_condition";

export interface FormulaProblem {
  code: FormulaProblemCode;
  /** Where it is in the text. */
  from: number;
  to: number;
  /** The text it is about. */
  found: string;
  /** What can stand there instead: the names close to it, or the options it can be. */
  instead?: string[];
}
export type FormulaCheck = { expr: Expr; problem?: undefined } | { expr?: undefined; problem: FormulaProblem };

/** The model with this formula out of the way: the rest of it compiles whatever is being written. */
export function modelBeside(model: Model, id: string): CompiledModel {
  return compile({
    ...model,
    formulas: model.formulas.map((f) => (f.id === id ? { ...f, expr: { k: "lit", v: 0 } } : f)),
  });
}

/**
 * Reads the text and asks the engine about it. `cm` is `modelBeside(model, id)`. A formula gives a number; `want` is
 * for a condition, which belongs to no formula and has no id.
 */
export function checkFormula(
  model: Model,
  cm: CompiledModel,
  id: string,
  text: string,
  want: "number" | "boolean" = "number",
): FormulaCheck {
  const read = parseExpression(text);
  if (!read.ok) return { problem: { code: read.problem, from: read.from, to: read.to, found: read.found } };
  return checkParsed(model, cm, id, text, read.expr, read.spans, want);
}

/** The same for an expression already read out of `text`, a line of a drawing for one: `spans` are places in `text`. */
export function checkParsed(
  model: Model,
  cm: CompiledModel,
  id: string,
  text: string,
  expr: Expr,
  spans: Map<Expr, [from: number, to: number]>,
  want: "number" | "boolean" = "number",
): FormulaCheck {
  for (const e of parts(expr)) if (e.k === "cmp") optionsAsText(model, e, spans);
  const say = (e: Expr, why: Why): FormulaCheck => {
    const [from, to] = spans.get(e) ?? [0, text.length];
    return { problem: { from, to, found: why.found ?? text.slice(from, to), code: why.code, instead: why.instead } };
  };
  if (id && refsOf(expr).has(id)) {
    const self = parts(expr).find((e) => e.k === "ref" && e.id === id) ?? expr;
    return say(self, { code: "itself" });
  }
  const wrong = innermost(cm, expr);
  if (wrong) return say(...reasonOf(model, cm, wrong));
  if (!checkExpression(cm, expr, want).ok)
    return say(expr, { code: want === "number" ? "not_a_number" : "not_a_condition" });
  return { expr };
}

const childrenOf = (e: Expr): Expr[] => {
  switch (e.k) {
    case "lit":
    case "ref":
      return [];
    case "and":
    case "or":
    case "fn":
      return e.xs;
    case "if":
      return [e.c, e.t, e.e];
    case "lookup":
      return e.keys;
    case "implies":
    case "cmp":
    case "arith":
      return [e.a, e.b];
    default:
      return [e.a];
  }
};
const parts = (e: Expr): Expr[] => [e, ...childrenOf(e).flatMap(parts)];

/** `colour = red` says what `colour = "red"` does, where red is one of its options and nothing else has that name. */
function optionsAsText(model: Model, e: Extract<Expr, { k: "cmp" }>, spans: Map<Expr, [number, number]>) {
  const named = (id: string) => model.attributes.some((a) => a.id === id) || model.formulas.some((f) => f.id === id);
  for (const [side, other] of [
    ["a", "b"],
    ["b", "a"],
  ] as const) {
    const [x, y] = [e[side], e[other]];
    if (x.k !== "ref" || y.k !== "ref" || named(y.id)) continue;
    const attribute = model.attributes.find((a) => a.id === x.id);
    if (attribute?.type !== "enum" || !attribute.options.some((o) => o.id === y.id)) continue;
    const at = spans.get(y);
    e[other] = { k: "lit", v: y.id };
    if (at) spans.set(e[other], at);
  }
}

/** The first part the engine refuses whose own parts it accepts. */
function innermost(cm: CompiledModel, e: Expr): Expr | null {
  if (checkExpression(cm, e).ok) return null;
  for (const x of childrenOf(e)) {
    const inside = innermost(cm, x);
    if (inside) return inside;
  }
  return e;
}

interface Why {
  code: FormulaProblemCode;
  found?: string;
  instead?: string[];
}

function reasonOf(model: Model, cm: CompiledModel, e: Expr): [at: Expr, why: Why] {
  const type = (x: Expr) => {
    const r = checkExpression(cm, x);
    return r.ok ? r.type : null;
  };
  const optionsOf = (x: Expr): string[] => {
    const a = x.k === "ref" ? model.attributes.find((y) => y.id === x.id) : undefined;
    return a && "options" in a ? a.options.map((o) => o.id) : [];
  };
  /** The first that is not of this type. */
  const not = (xs: Expr[], want: "number" | "boolean", code: FormulaProblemCode): [Expr, Why] => {
    const at = xs.find((x) => type(x) !== want);
    return [at ?? e, { code: at ? code : "arguments" }];
  };
  const missing = (x: Expr, wanted: string[]): [Expr, Why] | null => {
    const options = optionsOf(x);
    const found = wanted.find((v) => !options.includes(v));
    return found === undefined ? null : [e, { code: "unknown_option", found, instead: options }];
  };
  switch (e.k) {
    case "ref":
      return [e, { code: "unknown_name", instead: near(e.id, [...model.attributes, ...model.formulas]) }];
    case "not":
      return not([e.a], "boolean", "needs_yes_no");
    case "and":
    case "or":
      return not(e.xs, "boolean", "needs_yes_no");
    case "implies":
      return not([e.a, e.b], "boolean", "needs_yes_no");
    case "arith":
      return not([e.a, e.b], "number", "needs_number");
    case "fn":
      if ((e.f === "ceilTo" || e.f === "floorTo") && type(e.xs[0] as Expr) === "number")
        return [e.xs[1] ?? e, { code: "step" }];
      return not(e.xs, "number", "needs_number");
    case "if":
      return type(e.c) === "boolean" ? [e, { code: "branches" }] : [e.c, { code: "needs_yes_no" }];
    case "in":
      return missing(e.a, e.vs) ?? [e.a, { code: "needs_choice" }];
    case "has":
      return missing(e.a, [e.v]) ?? [e.a, { code: "needs_choice" }];
    case "sum":
      return missing(e.a, Object.keys(e.w ?? {})) ?? [e.a, { code: "needs_choice" }];
    case "cmp": {
      const [choice, value] = e.a.k === "lit" ? [e.b, e.a] : [e.a, e.b];
      if (value.k === "lit" && typeof value.v === "string" && type(choice) === "option")
        return missing(choice, [value.v]) ?? [e, { code: "compare" }];
      return [e, { code: "compare" }];
    }
    case "lookup": {
      const table = model.tables?.find((t) => t.id === e.table);
      if (!table) return [e, { code: "unknown_table", found: e.table, instead: model.tables?.map((t) => t.id) }];
      const columns = table.columns.map((c) => c.id);
      if (!columns.includes(e.column)) return [e, { code: "unknown_column", found: e.column, instead: columns }];
      return [e, { code: "key_count", instead: table.keys.map((k) => k.label ?? k.id) }];
    }
    default:
      return [e, { code: "compare" }];
  }
}

/** The ids and the names that look like what was typed, the closest first. */
function near(typed: string, all: { id: string; label?: string }[]): string[] {
  const plain = (s: string) =>
    s
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  const want = plain(typed);
  if (!want) return [];
  return all
    .map(({ id, label }) => ({ id, far: Math.min(...[id, label ?? id].map((s) => distance(want, plain(s)))) }))
    .filter(({ far }) => far <= Math.max(1, Math.round(want.length * 0.4)))
    .sort((a, b) => a.far - b.far || (a.id < b.id ? -1 : 1))
    .slice(0, 3)
    .map((x) => x.id);
}

/** How many letters to change, add or drop to go from one to the other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(
        (row[j] as number) + 1,
        (next[j - 1] as number) + 1,
        (row[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    row = next;
  }
  return row[b.length] as number;
}
