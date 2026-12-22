/**
 * What each Rule and Constraint does in one configuration (roadmap F3.7.12): whether a Rule's condition holds, whether
 * a Constraint is respected. For reading a configuration, never for deciding it: `evaluate` does that, and this looks
 * at the values it settled on. Pure and deterministic, in the model's own order.
 */
import { type Expr, refsOf } from "./ast.ts";
import { type CompiledModel, literalDomain } from "./compile.ts";
import { type AV, bitsOf, TRUE } from "./domain.ts";
import { resolve } from "./engine.ts";
import { evalB } from "./eval.ts";
import { compileExpr } from "./expr-compile.ts";
import { narrowBool } from "./narrow.ts";
import { propagate } from "./propagate.ts";
import type { Selections, SelectionValue } from "./schema.ts";

export interface LogicState {
  kind: "rule" | "constraint";
  id: string;
  /**
   * A Rule: `fired` or `idle`. A Constraint: `holds` or `violated`. `open` while a choice it reads is still to make;
   * `off` when it belongs to a module that is switched off.
   */
  state: "fired" | "idle" | "holds" | "violated" | "open" | "off";
}

export function logicStates(cm: CompiledModel, selections: Selections): LogicState[] {
  const { env, propagation } = resolve(cm, selections);
  const failed = propagation.failedAt === undefined ? undefined : cm.hard[propagation.failedAt];
  const failedId = failed?.id.replace(/\.\d+$/, "");
  const guard = new Map(cm.model.modules.map((m) => [m.id, m.toggle ? cm.attrIndex.get(m.toggle) : undefined]));
  /** Whether the element's module is on; undefined while its switch is undecided. */
  const on = (module: string | undefined): boolean | undefined => {
    const i = module === undefined ? undefined : guard.get(module);
    if (i === undefined) return true;
    const d = env[i];
    return d?.t !== "b" || (d.T && d.F) ? undefined : d.T;
  };
  const read = (module: string | undefined, expr: unknown, where: string): boolean | undefined | "off" => {
    const present = on(module);
    if (present === false) return "off";
    const v = evalB(compileExpr(cm, expr, where), env, cm);
    if (v.T === v.F) return undefined;
    // An undecided switch leaves a true condition undecided too, as in the engine's guards; a switch's own module
    // is on or off before anything else in it.
    return v.T && present === undefined ? undefined : v.T;
  };
  return [
    ...cm.model.rules.map((r): LogicState => {
      const v = read(r.module, r.when, r.id);
      return { kind: "rule", id: r.id, state: v === "off" ? "off" : v === undefined ? "open" : v ? "fired" : "idle" };
    }),
    ...cm.model.constraints.map((c): LogicState => {
      if (failed?.kind === "constraint" && failedId === c.id)
        return { kind: "constraint", id: c.id, state: "violated" };
      const v = read(c.module, c.expr, c.id);
      return {
        kind: "constraint",
        id: c.id,
        state: v === "off" ? "off" : v === undefined ? "open" : v ? "holds" : "violated",
      };
    }),
  ];
}

/**
 * What each of these conditions yields in one configuration: true, false, or undefined while a choice it reads is
 * still to make (or when it is not a condition on this model). To show a Rule's parts one by one in an editor.
 */
export function readConditions(
  cm: CompiledModel,
  selections: Selections,
  conditions: unknown[],
): (boolean | undefined)[] {
  const { env } = resolve(cm, selections);
  return conditions.map((c) => {
    try {
      const v = evalB(compileExpr(cm, c, "condition"), env, cm);
      return v.T === v.F ? undefined : v.T;
    } catch {
      return undefined;
    }
  });
}

/** The Rules none of these configurations sets off, in the model's order. Stops as soon as every Rule has fired. */
export function neverFired(cm: CompiledModel, configurations: Iterable<Selections>): string[] {
  const left = new Set(cm.model.rules.map((r) => r.id));
  for (const selections of configurations) {
    if (left.size === 0) break;
    for (const s of logicStates(cm, selections)) if (s.kind === "rule" && s.state === "fired") left.delete(s.id);
  }
  return [...left];
}

/** Values worth trying first for an open choice: the ends of a range, the options in the model's order. */
function candidates(d: AV): SelectionValue[] {
  switch (d.t) {
    case "b":
      return [...(d.T ? [true] : []), ...(d.F ? [false] : [])];
    case "n":
      return [d.lo, d.hi, d.int ? Math.floor((d.lo + d.hi) / 2) : (d.lo + d.hi) / 2].filter(Number.isFinite);
    case "e":
      return bitsOf(d.m).map((i) => d.opts[i] as string);
    case "m":
      return [bitsOf(d.may), bitsOf(d.must)].map((bits) => bits.map((i) => d.opts[i] as string));
    case "s":
      return [];
  }
}

/**
 * A configuration that sets this Rule off, with only the choices its condition reads: what to start a test case from.
 * The same Rule always gives the same one. Undefined when none is found this way, which does not prove there is none.
 */
export function firingExample(cm: CompiledModel, ruleId: string): Selections | undefined {
  const rule = cm.model.rules.find((r) => r.id === ruleId);
  if (!rule) return undefined;
  return exampleOf(cm, rule.module, rule.when as Expr, (tried) => !neverFired(cm, [tried]).includes(ruleId));
}

/** A configuration in which this condition holds, found the same way: what shows a Constraint at work. */
export function holdingExample(cm: CompiledModel, when: Expr, module?: string): Selections | undefined {
  return exampleOf(cm, module, when, (tried) => readConditions(cm, tried, [when])[0] === true);
}

function exampleOf(
  cm: CompiledModel,
  module: string | undefined,
  when: Expr,
  works: (tried: Selections) => boolean,
): Selections | undefined {
  const toggle = cm.model.modules.find((m) => m.id === module)?.toggle;
  const formulas = new Map(cm.model.formulas.map((f) => [f.id, f.expr as Expr]));
  const read = new Set<string>(toggle ? [toggle] : []);
  const collect = (expr: Expr) => {
    for (const id of refsOf(expr)) {
      if (read.has(id)) continue;
      read.add(id);
      const formula = formulas.get(id);
      if (formula) collect(formula);
    }
  };
  collect(when);
  for (const branch of when.k === "or" ? when.xs : [when]) {
    const condition = compileExpr(cm, branch, "example");
    const settled = (env: AV[]) => narrowBool(condition, true, env, cm) && propagate(cm, env).ok;
    let env = resolve(cm, {}, { skipDefaults: true }).env.slice();
    const t = toggle === undefined ? undefined : cm.attrIndex.get(toggle);
    if (t !== undefined) env[t] = TRUE;
    if (!settled(env)) continue;
    const selections: Selections = {};
    for (const a of cm.attrs) {
      if (!read.has(a.def.id)) continue;
      for (const value of candidates(env[a.i] as AV)) {
        const domain = literalDomain(a, value);
        const next = env.slice();
        if (!domain) continue;
        next[a.i] = domain;
        if (!settled(next)) continue;
        env = next;
        selections[a.def.id] = value;
        break;
      }
    }
    const { propagation } = resolve(cm, selections);
    if (propagation.ok && works(selections)) return selections;
  }
  return undefined;
}
