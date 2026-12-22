"use client";

import {
  availableValues,
  checkDraft,
  checkExpression,
  compile,
  type DraftDocument,
  evaluate,
  firingExample,
  logicStates,
  ProductModelSchema,
  readConditions,
  type Selections,
} from "@cpq-platform/engine";
import { useMemo } from "react";
import { elementOf } from "@/lib/model/graph";
import { at, keyOfPath, leavesOf, pathsOf } from "@/lib/model/rule-tree";
import type { Rule } from "../../../editor/_components/use-model-words";

/** The engine on the Rule as it is being written, in the browser: whether it accepts it, and each part with the test values. */
export function useRuleWork(document: DraftDocument, work: Rule, id: string, selections: Selections) {
  const rule = useMemo(() => ({ ...work, id }), [work, id]);
  const { edited, readable } = useMemo(() => {
    const { rules } = document.model;
    const without = { ...document, model: { ...document.model, rules: rules.filter((r) => r.id !== id) } };
    // Without an action it is not a Rule yet: the engine reads its conditions on the rest of the model.
    if (!rule.actions.length) return { edited: without, readable: true };
    const next = rules.some((r) => r.id === id) ? rules.map((r) => (r.id === id ? rule : r)) : [...rules, rule];
    const whole: DraftDocument = { ...document, model: { ...document.model, rules: next } };
    // A number out of any range, while it is typed, is not a model the engine can read.
    const readable = ProductModelSchema.safeParse(whole.model).success;
    return { edited: readable ? whole : without, readable };
  }, [document, rule, id]);
  const cm = useMemo(() => compile(edited.model), [edited]);
  const found = useMemo(
    () =>
      checkDraft(edited).diagnostics.filter((d) => {
        const ref = elementOf(edited.model, d);
        return (ref?.kind === "rule" && ref.id === rule.id) || d.related?.includes(rule.id);
      }),
    [edited, rule.id],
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
      readable,
      wrong,
      leaves,
      truth: new Map(paths.map((p, i) => [keyOfPath(p), answers[i]])),
      formulas,
      states: new Map(availableValues(cm, selections).attributes.map((a) => [a.id, a])),
      outcome: logicStates(cm, selections).find((s) => s.kind === "rule" && s.id === rule.id)?.state,
    };
  }, [cm, found, readable, rule, selections]);
}
export type RuleWork = ReturnType<typeof useRuleWork>;

/** The test values a saved Rule opens with: a configuration that sets it off, so that it is seen at work. */
export function openingValues(document: DraftDocument, id: string): Selections {
  return firingExample(compile(document.model), id) ?? {};
}
