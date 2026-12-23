/**
 * A Rule and a Constraint as the builder writes them (wireframe D37): both are a tree of conditions, `when`. A Rule
 * does something once it is true; a Constraint wants it true.
 */
import type { DraftDocument, Expr, LocalizedText } from "@cpq-platform/engine";
import type { RuleAction } from "./rule-actions";

type Model = DraftDocument["model"];
export type LogicKind = "rule" | "constraint";
export interface Logic {
  id: string;
  label?: string;
  module?: string;
  message?: LocalizedText;
  when: Expr;
  priority: number;
  actions: RuleAction[];
  severity: "hard" | "soft";
}

export const blankLogic: Logic = { id: "", when: { k: "lit", v: true }, priority: 0, actions: [], severity: "hard" };

export function logicOf(model: Model, kind: LogicKind, id: string): Logic | undefined {
  if (kind === "rule") {
    const rule = model.rules.find((r) => r.id === id);
    return rule && { ...rule, severity: "hard" };
  }
  const constraint = model.constraints.find((c) => c.id === id);
  if (!constraint) return undefined;
  const { expr, ...rest } = constraint;
  return { ...rest, when: expr, priority: 0, actions: [] };
}

/** The element of the model it stands for: what the draft's command carries. */
export function elementOfLogic(kind: "rule", logic: Logic): Model["rules"][number];
export function elementOfLogic(kind: "constraint", logic: Logic): Model["constraints"][number];
export function elementOfLogic(kind: LogicKind, logic: Logic): Model["rules"][number] | Model["constraints"][number];
export function elementOfLogic(kind: LogicKind, { when, priority, actions, severity, message, ...rest }: Logic) {
  return kind === "rule"
    ? { ...rest, when, priority, actions, ...(message === undefined ? {} : { message }) }
    : { ...rest, expr: when, severity, message: message ?? "" };
}

/** The model with this element as it is being written. */
export function withLogic(model: Model, kind: LogicKind, logic: Logic): Model {
  const put = <T extends { id: string }>(list: T[], x: T) =>
    list.some((y) => y.id === x.id) ? list.map((y) => (y.id === x.id ? x : y)) : [...list, x];
  return kind === "rule"
    ? { ...model, rules: put(model.rules, elementOfLogic("rule", logic)) }
    : { ...model, constraints: put(model.constraints, elementOfLogic("constraint", logic)) };
}
