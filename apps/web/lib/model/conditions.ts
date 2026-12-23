/**
 * The studio's condition builder (wireframe D6, first cut): a flat list of conditions joined by
 * "all" or "any", converted to and from the engine's expression AST (ADR 0008). Deeper nesting is
 * the visual editor's job (Fetta B); an expression this form cannot show is reported as complex
 * and left untouched.
 */
import { checkExpression, compile, type DraftDocument, type Expr } from "@cpq-platform/engine";

export type Op = "==" | "!=" | "<" | "<=" | ">" | ">=" | "in" | "notIn" | "has" | "hasNot";
export type Value = string | number | boolean | string[];
export interface Condition {
  attr: string;
  op: Op;
  value: Value;
}
/** Something a condition can read, as its fields need it. */
export interface Readable {
  id: string;
  label?: string;
  type: string;
  options?: { id: string; label?: string }[];
}

/** What a condition can read: the attributes, and the formulas that give a number or a yes/no. */
export function readsOf(model: DraftDocument["model"]): Readable[] {
  if (!model.formulas.length) return model.attributes;
  const cm = compile(model);
  return [
    ...model.attributes,
    ...model.formulas.flatMap(({ id, label }) => {
      const found = checkExpression(cm, { k: "ref", id });
      const type = found.ok ? { number: "decimal", boolean: "boolean" }[found.type as string] : "decimal";
      return type ? [{ id, label: label ?? id, type }] : [];
    }),
  ];
}

export interface ConditionGroup {
  join: "all" | "any";
  conditions: Condition[];
}

export const conditionToExpr = (c: Condition): Expr => {
  const a: Expr = { k: "ref", id: c.attr };
  switch (c.op) {
    case "in":
      return { k: "in", a, vs: c.value as string[] };
    case "notIn":
      return { k: "not", a: { k: "in", a, vs: c.value as string[] } };
    case "has":
      return { k: "has", a, v: String(c.value) };
    case "hasNot":
      return { k: "not", a: { k: "has", a, v: String(c.value) } };
    default:
      return { k: "cmp", op: c.op, a, b: { k: "lit", v: c.value as string | number | boolean } };
  }
};

/** A condition on options none of which has been chosen yet: there is nothing to save. */
export function undecided(e: Expr): boolean {
  switch (e.k) {
    case "in":
      return e.vs.length === 0;
    case "not":
      return undecided(e.a);
    case "and":
    case "or":
      return e.xs.some(undecided);
    case "implies":
      return undecided(e.a) || undecided(e.b);
    default:
      return false;
  }
}

/** An empty group is "always true". */
export function groupToExpr(g: ConditionGroup): Expr {
  if (g.conditions.length === 0) return { k: "lit", v: true };
  if (g.conditions.length === 1) return conditionToExpr(g.conditions[0] as Condition);
  return { k: g.join === "all" ? "and" : "or", xs: g.conditions.map(conditionToExpr) };
}

export const conditionFromExpr = (e: Expr): Condition | null => {
  if (e.k === "ref") return { attr: e.id, op: "==", value: true };
  if (e.k === "cmp" && e.a.k === "ref" && e.b.k === "lit") return { attr: e.a.id, op: e.op, value: e.b.v };
  if (e.k === "in" && e.a.k === "ref") return { attr: e.a.id, op: "in", value: e.vs };
  if (e.k === "has" && e.a.k === "ref") return { attr: e.a.id, op: "has", value: e.v };
  if (e.k === "not" && e.a.k === "in" && e.a.a.k === "ref") return { attr: e.a.a.id, op: "notIn", value: e.a.vs };
  if (e.k === "not" && e.a.k === "has" && e.a.a.k === "ref") return { attr: e.a.a.id, op: "hasNot", value: e.a.v };
  if (e.k === "not" && e.a.k === "ref") return { attr: e.a.id, op: "==", value: false };
  return null;
};

/** null when the expression is deeper than one group of conditions. */
export function groupFromExpr(e: Expr): ConditionGroup | null {
  if (e.k === "lit" && e.v === true) return { join: "all", conditions: [] };
  if (e.k === "and" || e.k === "or") {
    const conditions = e.xs.map(conditionFromExpr);
    if (conditions.some((c) => c === null)) return null;
    return { join: e.k === "and" ? "all" : "any", conditions: conditions as Condition[] };
  }
  const leaf = conditionFromExpr(e);
  return leaf ? { join: "all", conditions: [leaf] } : null;
}

const OPPOSITE: Record<Op, Op> = {
  "==": "!=",
  "!=": "==",
  "<": ">=",
  ">=": "<",
  ">": "<=",
  "<=": ">",
  in: "notIn",
  notIn: "in",
  has: "hasNot",
  hasNot: "has",
};
/** The same comparison turned round: another operator, or the other answer. */
export const opposite = (c: Condition): Condition =>
  typeof c.value === "boolean" && c.op === "==" ? { ...c, value: !c.value } : { ...c, op: OPPOSITE[c.op] };

/** What must hold for a group never to: each condition turned round, and «all» becomes «any». The form can show it again. */
export const forbidden = (g: ConditionGroup): ConditionGroup => ({
  join: g.join === "all" ? "any" : "all",
  conditions: g.conditions.map(opposite),
});

/** Constraint as "when … it must hold that …": implies(when, then), or just `then` when there is no "when". */
export function constraintToExpr(when: ConditionGroup, must: ConditionGroup): Expr {
  const t = groupToExpr(must);
  return when.conditions.length ? { k: "implies", a: groupToExpr(when), b: t } : t;
}

export function constraintFromExpr(e: Expr): { when: ConditionGroup; must: ConditionGroup } | null {
  if (e.k === "implies") {
    const when = groupFromExpr(e.a);
    const must = groupFromExpr(e.b);
    return when && must ? { when, must } : null;
  }
  const must = groupFromExpr(e);
  return must ? { when: { join: "all", conditions: [] }, must } : null;
}
