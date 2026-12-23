"use client";

import {
  availableValues,
  checkDraft,
  checkExpression,
  compile,
  type DraftDocument,
  evaluate,
  firingExample,
  holdingExample,
  logicStates,
  ProductModelSchema,
  readConditions,
  type Selections,
} from "@cpq-platform/engine";
import { useMemo } from "react";
import { undecided } from "@/lib/model/conditions";
import { elementOf } from "@/lib/model/graph";
import { type Logic, type LogicKind, withLogic } from "@/lib/model/logic";
import { at, isAlways, keyOfPath, leavesOf, pathsOf } from "@/lib/model/rule-tree";

/** The engine on a Rule or a Constraint as it is being written, in the browser: whether it accepts it, and each part with the test values. */
export function useRuleWork(document: DraftDocument, kind: LogicKind, work: Logic, id: string, selections: Selections) {
  const rule = useMemo(() => ({ ...work, id }), [work, id]);
  const { edited, readable } = useMemo(() => {
    // Without an action it is not a Rule yet, nor a Constraint without a condition: the engine reads what there is on
    // the rest of the model.
    if (!isWhole(kind, rule)) {
      const { rules, constraints } = document.model;
      const model = {
        ...document.model,
        rules: kind === "rule" ? rules.filter((r) => r.id !== id) : rules,
        constraints: kind === "constraint" ? constraints.filter((c) => c.id !== id) : constraints,
      };
      return { edited: { ...document, model }, readable: true };
    }
    const whole: DraftDocument = { ...document, model: withLogic(document.model, kind, rule) };
    // A number out of any range, while it is typed, is not a model the engine can read.
    const readable = ProductModelSchema.safeParse(whole.model).success;
    return { edited: readable ? whole : document, readable };
  }, [document, kind, rule, id]);
  const cm = useMemo(() => compile(edited.model), [edited]);
  /** Of the whole draft with this change in it, saved or not. */
  const verdict = useMemo(() => ({ model: edited.model, diagnostics: checkDraft(edited).diagnostics }), [edited]);
  const found = useMemo(
    () =>
      verdict.diagnostics.filter((d) => {
        const ref = elementOf(verdict.model, d);
        return (ref?.kind === kind && ref.id === rule.id) || d.related?.includes(rule.id);
      }),
    [verdict, kind, rule.id],
  );
  return useMemo(() => {
    const paths = pathsOf(rule.when);
    const answers = readConditions(
      cm,
      selections,
      paths.map((p) => at(rule.when, p)),
    );
    const leaves = leavesOf(rule.when);
    const wrong = new Set(
      leaves.filter((l) => !checkExpression(cm, l.expr, "boolean").ok).map((l) => keyOfPath(l.path)),
    );
    const { formulas } = evaluate(cm, selections);
    return {
      cm,
      found,
      verdict,
      readable,
      wrong,
      leaves,
      truth: new Map(paths.map((p, i) => [keyOfPath(p), answers[i]])),
      formulas,
      states: new Map(availableValues(cm, selections).attributes.map((a) => [a.id, a])),
      outcome: logicStates(cm, selections).find((s) => s.kind === kind && s.id === rule.id)?.state,
    };
  }, [cm, found, verdict, kind, readable, rule, selections]);
}
export type RuleWork = ReturnType<typeof useRuleWork>;

/** Whether it says enough to be one: a Rule does something, a Constraint wants something. */
export const isWhole = (kind: LogicKind, logic: Logic) =>
  (kind === "rule" ? logic.actions.length > 0 : !isAlways(logic.when)) && !undecided(logic.when);

/**
 * The test values a saved one opens with: a configuration that sets the Rule off, or that the Constraint is about, so
 * that it is seen at work.
 */
export function openingValues(document: DraftDocument, kind: LogicKind, id: string): Selections {
  if (kind === "rule") return firingExample(compile(document.model), id) ?? {};
  const constraint = document.model.constraints.find((c) => c.id === id);
  if (!constraint) return {};
  const { expr, module } = constraint;
  return holdingExample(compile(document.model), expr.k === "implies" ? expr.a : expr, module) ?? {};
}
