/**
 * A Rule's condition as a tree to edit on the map (wireframe D37): AND and OR groups, NOT, and the conditions they
 * hold, each found by its path from the top (`[]` is the whole condition, `[1, 0]` the first part of its second one).
 * What a Constraint wants is the same tree, with one joint more: when this holds, that must hold too.
 * Every change gives a new expression in the engine's own form (ADR 0008); nothing here decides what it is worth.
 */
import { type DraftDocument, type Expr, refsOf } from "@cpq-platform/engine";
import { type Condition, conditionFromExpr, conditionToExpr, opposite } from "./conditions";

export type Path = number[];
export type Group = Extract<Expr, { k: "and" | "or" }>;
type Rule = DraftDocument["model"]["rules"][number];

export const isAlways = (e: Expr) => e.k === "lit" && e.v === true;
const ALWAYS: Expr = { k: "lit", v: true };

/** AND, OR, «when… it must hold that…» and a NOT over something no single condition says are the joints; all the rest is a condition. */
export type Part =
  | { kind: "and" | "or"; parts: Expr[] }
  | { kind: "not"; parts: [Expr] }
  | { kind: "implies"; parts: [when: Expr, must: Expr] }
  | { kind: "condition"; condition: Condition | null };

export function partOf(e: Expr): Part {
  if (e.k === "and" || e.k === "or") return { kind: e.k, parts: e.xs };
  if (e.k === "implies") return { kind: "implies", parts: [e.a, e.b] };
  const condition = conditionFromExpr(e);
  if (!condition && e.k === "not") return { kind: "not", parts: [e.a] };
  return { kind: "condition", condition };
}
const partsOf = (e: Expr): Expr[] => {
  const p = partOf(e);
  return p.kind === "condition" ? [] : p.parts;
};

export const keyOfPath = (path: Path) => ["when", ...path].join(".");
export const pathOfKey = (key: string): Path | null =>
  /^when(\.\d+)*$/.test(key) ? key.split(".").slice(1).map(Number) : null;

export function at(e: Expr, path: Path): Expr | undefined {
  return path.reduce<Expr | undefined>((now, i) => (now ? partsOf(now)[i] : undefined), e);
}

/** The expression with the part at `path` changed. */
export function put(e: Expr, path: Path, next: Expr): Expr {
  const [i, ...rest] = path;
  if (i === undefined) return next;
  if (e.k === "and" || e.k === "or") return { ...e, xs: e.xs.map((x, j) => (j === i ? put(x, rest, next) : x)) };
  if (e.k === "implies" && i === 1) return { ...e, b: put(e.b, rest, next) };
  return e.k === "not" || e.k === "implies" ? { ...e, a: put(e.a, rest, next) } : e;
}

/**
 * Without the part at `path`; a group left with one part is that part, one left with none goes too. Without its
 * «when» what must hold always must; without what must hold, the «when» says nothing and goes with it.
 */
export function remove(e: Expr, path: Path): Expr {
  const i = path.at(-1);
  if (i === undefined) return ALWAYS;
  const up = path.slice(0, -1);
  const parent = at(e, up);
  if (parent?.k === "implies" && i === 0) return put(e, up, parent.b);
  if (!parent || (parent.k !== "and" && parent.k !== "or")) return remove(e, up);
  const xs = parent.xs.filter((_, j) => j !== i);
  if (xs.length === 0) return remove(e, up);
  return put(e, up, xs.length === 1 ? (xs[0] as Expr) : { ...parent, xs });
}

export interface Added {
  when: Expr;
  /** Where what was added is. */
  path: Path;
}

/** Another condition where the person is: in the chosen group, or beside the chosen condition. */
export function addCondition(when: Expr, path: Path, condition: Expr): Added {
  if (isAlways(when)) return { when: condition, path: [] };
  const here = at(when, path);
  if (here?.k === "and" || here?.k === "or")
    return { when: put(when, path, { ...here, xs: [...here.xs, condition] }), path: [...path, here.xs.length] };
  const up = path.slice(0, -1);
  // The two sides of a «when» stay apart: a second condition joins its own.
  if (here && path.length && at(when, up)?.k === "implies") return wrap(when, path, "and", condition);
  if (path.length) return addCondition(when, up, condition);
  return { when: { k: "and", xs: [when, condition] }, path: [1] };
}

/** A group round the chosen part, with a second condition to correct: AND and OR say something only between two. */
export function wrap(when: Expr, path: Path, join: Group["k"], condition: Expr): Added {
  const here = at(when, path);
  if (isAlways(when) || !here) return addCondition(when, [], condition);
  return { when: put(when, path, { k: join, xs: [here, condition] }), path: [...path, 1] };
}

/** A «when» before the chosen part: it must hold only then. */
export function onlyWhen(when: Expr, path: Path, condition: Expr): Added {
  const here = at(when, path);
  if (isAlways(when) || !here) return addCondition(when, [], condition);
  return { when: put(when, path, { k: "implies", a: condition, b: here }), path: [...path, 0] };
}

/** The opposite of a part, said the shortest way: another operator, the other answer, a NOT in front or one less. */
export function negate(e: Expr): Expr {
  if (e.k === "not" && partOf(e).kind === "not") return e.a;
  const c = conditionFromExpr(e);
  return c ? conditionToExpr(opposite(c)) : { k: "not", a: e };
}

export interface Leaf {
  path: Path;
  expr: Expr;
  /** The attributes and formulas it reads. */
  reads: string[];
}
export function leavesOf(e: Expr, path: Path = []): Leaf[] {
  const part = partOf(e);
  if (part.kind === "condition") return isAlways(e) ? [] : [{ path, expr: e, reads: [...new Set(refsOf(e))] }];
  return part.parts.flatMap((x, i) => leavesOf(x, [...path, i]));
}

/** Every part, the whole first. */
export function pathsOf(e: Expr, path: Path = []): Path[] {
  return [path, ...partsOf(e).flatMap((x, i) => pathsOf(x, [...path, i]))];
}

/** A tree written out, a line for each part, as a modeler would type it. */
function treeLines(e: Expr, head: string, text: (e: Expr) => string): string[] {
  const go = (e: Expr, indent: string, head: string, tail: string): string[] => {
    const part = partOf(e);
    if (part.kind === "condition") return [`${indent}${head}${isAlways(e) ? "always" : text(e)}${tail}`];
    const name = { and: "all", or: "any", not: "not", implies: "implies" }[part.kind];
    const inner = part.parts.flatMap((x, i) => go(x, `${indent}  `, "", i + 1 < part.parts.length ? "," : `)${tail}`));
    return [`${indent}${head}${name}(`, ...inner];
  };
  return go(e, "", head, "");
}

/** The Rule written out. */
export function ruleLines(rule: Pick<Rule, "when" | "actions">, text: (e: Expr) => string): string[] {
  const actions = rule.actions.map((a) => {
    const values = a.do === "hide" ? [] : a.do === "setDefault" ? [a.value] : a.values;
    const only = values.length === 1 && values[0] === true;
    return `${a.do}(${a.attr}${values.length && !only ? ` = ${values.join(" | ")}` : ""})`;
  });
  return [...treeLines(rule.when, "when ", text), ...actions.map((a, i) => `${i ? "     " : "then "}${a}`)];
}

/** What a Constraint wants, written out: when, if it is not always, and what must hold. */
export function constraintLines(expr: Expr, text: (e: Expr) => string): string[] {
  if (expr.k !== "implies") return treeLines(expr, "must ", text);
  return [...treeLines(expr.a, "when ", text), ...treeLines(expr.b, "must ", text)];
}

export const RULE_NODE = { attribute: 190, condition: 210, joint: 56, action: 210, jointHeight: 30 } as const;
const ROW = 118;
const HEAD = 76;
const LINE = 30;
const GUTTER = 50;
const STEP = 92;
/** More room before the joint of a «when», for the words on its lines. */
const WORDS = 60;

export interface RuleBox {
  key: string;
  kind: "attribute" | "condition" | "and" | "or" | "not" | "implies" | "always" | "action" | "otherwise";
  x: number;
  y: number;
  width: number;
  height: number;
  path?: Path;
  leaf?: Leaf;
  /** Which of the Rule's actions. */
  action?: number;
}
export interface RuleLine {
  id: string;
  from: string;
  to: string;
  /** The part whose answer runs along it. */
  path: Path;
  /** Which side of a «when» it comes from. */
  side?: "when" | "must";
  end?: "then" | "otherwise";
}

/**
 * Where everything stands: what is read on the left, a row for each condition, the joints after the conditions they
 * hold, halfway down them, and what comes of it on the right: `ends` nodes, and with `otherwise` what happens when it
 * does not hold.
 */
export function ruleGraph(
  when: Expr,
  { ends, otherwise }: { ends: number; otherwise: boolean },
): { nodes: RuleBox[]; lines: RuleLine[] } {
  const nodes: RuleBox[] = [];
  const lines: RuleLine[] = [];
  const conditionX = RULE_NODE.attribute + GUTTER;
  const jointX = conditionX + RULE_NODE.condition + GUTTER;
  let y = 0;
  /** Places a part; gives how many joints deep it is and the middle of it down the map. */
  const place = (e: Expr, path: Path): { deep: number; middle: number } => {
    const part = partOf(e);
    const key = keyOfPath(path);
    if (part.kind === "condition") {
      const always = isAlways(e);
      const leaf = always ? undefined : { path, expr: e, reads: [...new Set(refsOf(e))] };
      const middle = y + HEAD / 2;
      nodes.push({
        key,
        kind: always ? "always" : "condition",
        x: conditionX,
        y,
        width: RULE_NODE.condition,
        height: HEAD,
        path,
        leaf,
      });
      let height = HEAD;
      if (leaf?.reads.length) {
        height = 59 + LINE * leaf.reads.length;
        nodes.push({ key: `read:${key}`, kind: "attribute", x: 0, y, width: RULE_NODE.attribute, height, path, leaf });
        lines.push({ id: `read:${key}`, from: `read:${key}`, to: key, path });
      }
      y += Math.max(ROW, height + 28);
      return { deep: 0, middle };
    }
    const placed = part.parts.map((x, i) => place(x, [...path, i]));
    const deep = Math.max(...placed.map((p) => p.deep)) + 1;
    const middle = (Math.min(...placed.map((p) => p.middle)) + Math.max(...placed.map((p) => p.middle))) / 2;
    nodes.push({
      key,
      kind: part.kind,
      x: jointX + (deep - 1) * STEP + (part.kind === "implies" ? WORDS : 0),
      y: middle - RULE_NODE.jointHeight / 2,
      width: RULE_NODE.joint,
      height: RULE_NODE.jointHeight,
      path,
    });
    part.parts.forEach((_, i) => {
      const child = [...path, i];
      const side = part.kind === "implies" ? (i === 0 ? ("when" as const) : ("must" as const)) : undefined;
      lines.push({ id: `part:${keyOfPath(child)}`, from: keyOfPath(child), to: key, path: child, side });
    });
    return { deep, middle };
  };
  const top = place(when, []);
  const actionX = jointX + top.deep * STEP + (top.deep ? GUTTER : 60) + (partOf(when).kind === "implies" ? WORDS : 0);
  const step = 59 + LINE + 24;
  let actionY = Math.max(0, top.middle - HEAD / 2 - ((ends - 1) * step) / 2);
  for (let i = 0; i < ends; i++) {
    const key = `then.${i}`;
    nodes.push({
      key,
      kind: "action",
      x: actionX,
      y: actionY,
      width: RULE_NODE.action,
      height: HEAD + LINE,
      action: i,
    });
    lines.push({ id: key, from: keyOfPath([]), to: key, path: [], end: "then" });
    actionY += step;
  }
  if (otherwise && !isAlways(when)) {
    nodes.push({
      key: "otherwise",
      kind: "otherwise",
      x: actionX,
      y: actionY + 40,
      width: RULE_NODE.action,
      height: 59,
    });
    lines.push({ id: "otherwise", from: keyOfPath([]), to: "otherwise", path: [], end: "otherwise" });
  }
  return { nodes, lines };
}
