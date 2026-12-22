"use client";

import {
  type AttributeState,
  availableValues,
  compile,
  type DraftDocument,
  type Explanation,
  evaluate,
  offeredOptions,
  price,
  type Selections,
  type SelectionValue,
} from "@cpq-platform/engine";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { formatMinor } from "@/lib/model/money";
import { asked } from "./asked";

export type Step = { id: string; label: string; attrs: string[] };

/**
 * The engine in the browser, on a published version: every choice shows at once what is still allowed, why
 * the rest is not, and the price. The server runs it again on what is saved or sent (ADR 0012). The logic of the
 * seller's configurator (board G2), for the widget on the customer's site (board H1); G2 moves onto it the next
 * time its page is checked against its board.
 *
 * The steps: the choices outside any module first, then one per module, each only while something in it is
 * asked. Measures (quantities) are kept apart: in made-to-measure every choice depends on them.
 */
export function useConfiguration(document: DraftDocument, today: string, initial: Selections = {}) {
  const t = useTranslations("Configure");
  const locale = useLocale();
  const cm = useMemo(() => compile(document.model), [document]);
  const [selections, setSelections] = useState<Selections>(initial);
  const run = useMemo(() => {
    const start = performance.now();
    const domain = availableValues(cm, selections);
    const evaluation = evaluate(cm, selections);
    const quote = price(cm, document.priceLists, selections, { date: today });
    return { domain, evaluation, quote, ms: Math.max(1, Math.round(performance.now() - start)) };
  }, [cm, document, selections, today]);
  const { domain, evaluation, quote } = run;
  // A number's range comes from the other choices: with its own value in, it would shrink to that value.
  // So are an enum's options: with its own choice in, every other option would read "another one is chosen".
  const ranges = useMemo(() => {
    const out = new Map<string, Pick<AttributeState, "range" | "options">>();
    for (const a of document.model.attributes) {
      const numeric = a.type === "integer" || a.type === "decimal" || a.type === "quantity";
      if ((!numeric && a.type !== "enum") || selections[a.id] === undefined) continue;
      const { [a.id]: _own, ...others } = selections;
      const free = availableValues(cm, others).attributes.find((x) => x.id === a.id);
      out.set(a.id, numeric ? { range: free?.range } : { options: free?.options });
    }
    return out;
  }, [cm, document, selections]);
  const defs = new Map(document.model.attributes.map((a) => [a.id, a]));
  const states = new Map(domain.attributes.map((a) => [a.id, a]));
  const shownAttr = (id: string) => {
    const a = states.get(id);
    return a !== undefined && a.active !== false && !a.hidden;
  };
  // What the choices before it already rule out isn't shown at all, and a question left with one answer isn't asked.
  const offered = useMemo(() => offeredOptions(cm, selections), [cm, selections]);
  const question = (id: string) => {
    const def = defs.get(id);
    return def && shownAttr(id) ? asked(def, offered[id], selections[id] ?? states.get(id)?.value) : null;
  };
  const asks = (id: string) => question(id) !== null;
  const stateOf = (id: string): AttributeState | undefined => {
    const a = states.get(id);
    const free = ranges.get(id);
    return a && free ? { ...a, ...free } : a;
  };
  const number = (n: number) => new Intl.NumberFormat(locale, { useGrouping: "always" }).format(n);
  const money = (minor: string | number | bigint) =>
    quote.ok ? formatMinor(String(minor), quote.currency, locale) : String(minor);

  const steps = useMemo(() => {
    const model = document.model;
    const modules = new Set(model.modules.map((m) => m.id));
    const loose = model.attributes.filter((a) => !a.module || !modules.has(a.module)).map((a) => a.id);
    const out: Step[] = loose.length ? [{ id: "_main", label: t("general"), attrs: loose }] : [];
    for (const m of model.modules)
      out.push({
        id: m.id,
        label: m.label ?? m.id,
        attrs: model.attributes.filter((a) => a.module === m.id).map((a) => a.id),
      });
    return out;
  }, [document, t]);
  const shown = steps.filter((s) => s.attrs.some(asks));
  const [stepId, setStepId] = useState<string | undefined>(undefined);
  const index = Math.max(
    0,
    shown.findIndex((s) => s.id === stepId),
  );
  const current = shown[index];
  const measures = document.model.attributes.filter((a) => a.type === "quantity" && shownAttr(a.id)).map((a) => a.id);
  const own = current ? current.attrs.filter((id) => asks(id) && !measures.includes(id)) : [];

  const set = (id: string, v: SelectionValue | undefined) =>
    setSelections((s) => {
      const next = { ...s };
      if (v === undefined || v === "" || (typeof v === "number" && Number.isNaN(v))) delete next[id];
      else next[id] = v;
      return next;
    });

  const why = (b: Explanation | "selected-other" | undefined) =>
    b === undefined
      ? ""
      : b === "selected-other"
        ? t("selectedOther")
        : b.kind === "lookahead"
          ? t("lookahead")
          : b.message;

  // What a step holds, in a few words: its measures side by side, its choices by name; "to choose" while empty.
  const summary = (step: Step) => {
    const sizes: string[] = [];
    let unit = "";
    const words: string[] = [];
    for (const id of step.attrs) {
      const def = defs.get(id);
      const v = selections[id];
      if (!def || v === undefined || !shownAttr(id)) continue;
      if (def.type === "quantity" && typeof v === "number") {
        sizes.push(number(v));
        unit = def.unit;
      } else if (def.type === "enum")
        words.push((def.options.find((o) => o.id === v)?.label ?? String(v)).toLocaleLowerCase(locale));
      else if (def.type === "multiEnum" && Array.isArray(v))
        words.push(...v.map((x) => (def.options.find((o) => o.id === x)?.label ?? x).toLocaleLowerCase(locale)));
      else if ((def.type === "integer" || def.type === "decimal") && typeof v === "number") words.push(number(v));
    }
    const text = [sizes.length ? `${sizes.join(" × ")} ${unit}`.trim() : "", ...words].filter(Boolean).join(", ");
    return text || t("toChoose");
  };
  // A step is done when everything it asks for is chosen, or decided by a rule; a proposed value is not a choice.
  const done = (step: Step) => {
    const open = step.attrs.filter((id) => asks(id) && defs.get(id)?.type !== "boolean");
    return (
      open.length > 0 &&
      open.every((id) => {
        const s = states.get(id);
        return (
          selections[id] !== undefined || (s?.value !== undefined && s.source !== undefined && s.source !== "default")
        );
      })
    );
  };
  const completed = shown.filter((s) => s !== current && done(s)).map((s) => s.id);
  const order = shown.map((s) => s.id);

  // What choosing another option would change in the price; nothing when it can't be priced.
  const delta = (id: string, option: string) => {
    if (!quote.ok) return null;
    const other = price(cm, document.priceLists, { ...selections, [id]: option }, { date: today });
    if (!other.ok) return null;
    const d = BigInt(other.net) - BigInt(quote.net);
    return d === 0n ? t("included") : money(d);
  };

  const go = (to: number) => {
    const next = shown[to];
    if (next) setStepId(next.id);
  };

  return {
    cm,
    selections,
    set,
    run,
    domain,
    evaluation,
    quote,
    valid: evaluation.status.startsWith("valid"),
    defs,
    question,
    shownAttr,
    stateOf,
    number,
    money,
    /** Every step, asked or not: what the engine decided in one is still told. */
    steps,
    shown,
    index,
    current,
    setStepId,
    go,
    measures,
    own,
    why,
    summary,
    completed,
    order,
    delta,
  };
}
