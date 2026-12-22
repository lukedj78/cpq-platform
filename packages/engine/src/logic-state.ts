/**
 * What each Rule and Constraint does in one configuration (roadmap F3.7.12): whether a Rule's condition holds, whether
 * a Constraint is respected. For reading a configuration, never for deciding it: `evaluate` does that, and this looks
 * at the values it settled on. Pure and deterministic, in the model's own order.
 */
import type { CompiledModel } from "./compile.ts";
import { resolve } from "./engine.ts";
import { evalB } from "./eval.ts";
import { compileExpr } from "./expr-compile.ts";
import type { Selections } from "./schema.ts";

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
