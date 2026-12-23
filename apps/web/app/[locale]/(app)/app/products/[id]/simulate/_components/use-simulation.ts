"use client";

import {
  compile,
  type DraftDocument,
  type Explanation,
  evaluate,
  logicStates,
  price,
  type Selections,
} from "@cpq-platform/engine";
import { useMemo } from "react";
import { statesOf } from "@/lib/model/drawing";

/** A value the other choices leave out, and what leaves it out. */
export interface Exclusion {
  attribute: string;
  value: string;
  because: Explanation;
}

/** The engine on the draft, in the browser: the same functions the configurator runs, plus what each element did. */
export function useSimulation(document: DraftDocument, selections: Selections, today: string) {
  const cm = useMemo(() => compile(document.model), [document]);
  return useMemo(() => {
    const start = performance.now();
    const evaluation = evaluate(cm, selections);
    const quote = price(cm, document.priceLists, selections, { date: today });
    const logic = new Map(logicStates(cm, selections).map((s) => [`${s.kind}:${s.id}`, s.state]));
    // With its own choice in, an attribute's other values would only read "another one is chosen".
    const states = statesOf(cm, selections);
    const excluded: Exclusion[] = [...states.values()].flatMap((a) =>
      a.active === false || a.hidden
        ? []
        : (a.options ?? []).flatMap((o) =>
            // A yes/no left with one answer is set, not cut short: its value says so.
            typeof o.id === "string" && !o.allowed && o.because && o.because !== "selected-other"
              ? [{ attribute: a.id, value: o.id, because: o.because }]
              : [],
          ),
    );
    return { cm, states, evaluation, quote, logic, excluded, ms: Math.max(1, Math.round(performance.now() - start)) };
  }, [cm, document, selections, today]);
}

export type Simulation = ReturnType<typeof useSimulation>;
