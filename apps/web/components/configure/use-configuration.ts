"use client";

import {
  type AttributeState,
  availableValues,
  compile,
  type DraftDocument,
  type Explanation,
  evaluate,
  type OrgPriceList,
  offeredOptions,
  previewChoice,
  priceWithOrgList,
  type Selections,
  type SelectionValue,
} from "@cpq-platform/engine";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { formatMinor } from "@/lib/model/money";
import { asked } from "./asked";
import { changeRows } from "./change-rows";
import { keptRange } from "./limits";
import { clashes, stepState, useVisited, wayOn } from "./step-state";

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
export function useConfiguration(
  document: DraftDocument,
  today: string,
  orgPriceList: OrgPriceList | null,
  initial: Selections = {},
) {
  const t = useTranslations("Configure");
  const locale = useLocale();
  const cm = useMemo(() => compile(document.model), [document]);
  const [selections, setSelections] = useState<Selections>(initial);
  // Measures past their limits: they stay in their field, marked, and never reach the engine (as in the seller's page).
  const [rejected, setRejected] = useState<Record<string, number>>({});
  const run = useMemo(() => {
    const start = performance.now();
    const domain = availableValues(cm, selections);
    const evaluation = evaluate(cm, selections);
    const quote = priceWithOrgList(cm, document.priceLists, selections, { date: today }, orgPriceList);
    return { domain, evaluation, quote, ms: Math.max(1, Math.round(performance.now() - start)) };
  }, [cm, document, selections, today, orgPriceList]);
  const { domain, evaluation, quote } = run;
  const { visited, pass } = useVisited(false);
  // A number's range comes from the other choices: with its own value in, it would shrink to that value.
  // So are an option's: with its own choice in, every other one, "off" for a switch included, would read "another one
  // is chosen", and what was switched on could never be switched off.
  const ranges = useMemo(() => {
    const out = new Map<string, Pick<AttributeState, "range" | "options">>();
    const stepOf = new Map(document.model.attributes.map((a) => [a.id, a.module ?? "_main"]));
    const settled = (id: string) => visited(stepOf.get(id) ?? "_main");
    for (const a of document.model.attributes) {
      const numeric = a.type === "integer" || a.type === "decimal" || a.type === "quantity";
      if (a.type === "string" || (!numeric && selections[a.id] === undefined)) continue;
      const { [a.id]: _own, ...others } = selections;
      const free = availableValues(cm, others).attributes.find((x) => x.id === a.id);
      // A measure stops where it would leave another choice empty (limits.ts).
      out.set(
        a.id,
        numeric ? { range: keptRange(cm, selections, domain, a.id, free?.range, settled) } : { options: free?.options },
      );
    }
    return out;
  }, [cm, document, selections, domain, visited]);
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

  const outside = (id: string, n: number) => {
    const r = stateOf(id)?.range;
    return r !== undefined && (n < r.min || n > r.max);
  };
  // Another choice may have made room for a measure turned down before: it goes in now.
  const fits = Object.entries(rejected).find(([id, n]) => !outside(id, n));
  if (fits) {
    const [id, n] = fits;
    setRejected(({ [id]: _in, ...rest }) => rest);
    setSelections((x) => ({ ...x, [id]: n }));
  }

  const set = (id: string, v: SelectionValue | undefined) => {
    if (typeof v === "number" && outside(id, v)) return setRejected((x) => ({ ...x, [id]: v }));
    setRejected(({ [id]: _was, ...rest }) => rest);
    setSelections((s) => {
      const next = { ...s };
      if (v === undefined || v === "" || (typeof v === "number" && Number.isNaN(v))) delete next[id];
      else next[id] = v;
      return next;
    });
  };

  const why = (b: Explanation | "selected-other" | undefined) =>
    b === undefined
      ? ""
      : b === "selected-other"
        ? t("selectedOther")
        : b.kind === "lookahead"
          ? t("lookahead")
          : b.message;

  /** A value in the person's words: "3.000 mm", "RAL 7016", "Sì"; empty while nothing is chosen. */
  const say = (id: string, v: SelectionValue | undefined): string => {
    const def = defs.get(id);
    if (!def || v === undefined) return "";
    if (typeof v === "number") return `${number(v)}${def.type === "quantity" ? ` ${def.unit}` : ""}`;
    if (typeof v === "boolean") return t(v ? "yes" : "no");
    const option = (x: string) =>
      def.type === "enum" || def.type === "multiEnum" ? (def.options.find((o) => o.id === x)?.label ?? x) : x;
    return Array.isArray(v) ? v.map(option).join(", ") : option(v);
  };
  /**
   * Board H6: what makes room for an option out of reach. The engine finds the fewest choices that give way
   * (previewChoice); each comes back with the value it would take, or none when it is to be chosen again. Null when
   * nothing the person can change brings the option back.
   */
  const wayTo = (id: string, option: string) => {
    const p = previewChoice(cm, selections, id, option);
    if (!p) return null;
    const rows = changeRows(p.changes, { asked: () => true, text: (x, side) => say(x.attr, x[side]), gone: "" });
    return {
      gives: rows
        .filter((r) => r.id !== id && p.gaveWay.includes(r.id))
        .map((r) => ({
          label: defs.get(r.id)?.label ?? r.id,
          to: r.to,
          number: typeof p.selections[r.id] === "number",
        })),
      apply: () => {
        setRejected({});
        setSelections(p.selections);
      },
    };
  };

  // Where each step stands, from the engine's evaluation (step-state.ts): done, or visited with something missing.
  const standing = shown.map((s) => ({
    id: s.id,
    wrong: s.attrs.some((id) => rejected[id] !== undefined || clashes(evaluation, id)),
    ...stepState({
      asked: s.attrs.flatMap((id) => (asks(id) ? (defs.get(id) ?? []) : [])),
      visited: visited(s.id),
      evaluation,
      chosen: (id) => selections[id] !== undefined || states.get(id)?.source === "forced",
    }),
  }));
  const others = standing.filter((s) => s.id !== current?.id && !s.wrong);
  const completed = others.filter((s) => s.state === "done").map((s) => s.id);
  const incomplete = others.filter((s) => s.state === "incomplete").map((s) => s.id);
  const way = wayOn(standing, index);
  const order = shown.map((s) => s.id);

  // What choosing another option would change in the price; nothing when it can't be priced.
  const delta = (id: string, option: string) => {
    if (!quote.ok) return null;
    const other = priceWithOrgList(
      cm,
      document.priceLists,
      { ...selections, [id]: option },
      { date: today },
      orgPriceList,
    );
    if (!other.ok) return null;
    const d = BigInt(other.net) - BigInt(quote.net);
    return d === 0n ? t("included") : money(d);
  };

  const go = (to: number) => {
    const next = shown[to];
    if (!next) return;
    pass(order, index, to);
    setStepId(next.id);
  };

  return {
    cm,
    selections,
    /** What a field holds: a measure past its limits too, which the engine never gets. */
    typed: (id: string) => rejected[id] ?? selections[id],
    set,
    run,
    domain,
    evaluation,
    quote,
    valid: evaluation.status.startsWith("valid") && Object.keys(rejected).length === 0,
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
    go,
    measures,
    own,
    why,
    say,
    wayTo,
    completed,
    incomplete,
    way,
    order,
    delta,
  };
}
