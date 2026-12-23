import { type DraftDocument, textIn } from "@cpq-platform/engine";
import type { FlowEdgeItem } from "@cpq-platform/ui/components/flow";
import type { useTranslations } from "next-intl";
import { type ExprWords, exprText } from "./expr-text";
import { type Attribute, type ColumnTitle, type ElementRef, type GraphEdge, LOOSE } from "./graph";
import { calledOf, spoken } from "./names";

type Model = DraftDocument["model"];
export type Rule = Model["rules"][number];
type Expr = Rule["when"];
/** The «Map» messages, from the browser's hook or the server's. */
export type MapWords = ReturnType<typeof useTranslations<"Map">>;

/** The model in a modeler's words: names instead of ids, a Rule as a sentence, an attribute's values in short. */
export function modelWords(model: Model, t: MapWords, locale: string) {
  const attributes = new Map(model.attributes.map((a) => [a.id, a]));
  const formulas = new Map(model.formulas.map((f) => [f.id, f]));
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 6, useGrouping: "always" });
  const words: ExprWords = {
    name: (id) =>
      attributes.get(id)?.label ??
      formulas.get(id)?.label ??
      (attributes.has(id) || formulas.has(id) ? spoken(id) : id),
    value: (attribute, value) => {
      if (typeof value === "boolean") return t(value ? "yes" : "no");
      const a = attributes.get(attribute);
      const option = a && "options" in a ? a.options.find((o) => o.id === value) : undefined;
      return option?.label ?? value;
    },
    and: t("and"),
    or: t("or"),
    not: t("not"),
  };
  const expr = (e: Expr) => exprText(e, locale, words);
  const action = (a: Rule["actions"][number]): string => {
    const attribute = words.name(a.attr);
    if (a.do === "hide") return t("action.hide", { attribute });
    if (a.do === "setDefault")
      return t("action.setDefault", {
        attribute,
        value: typeof a.value === "number" ? number.format(a.value) : words.value(a.attr, a.value),
      });
    // «Richiede Montante centrale» says it all for a yes; a no and a choice need their value.
    if (a.values.length === 1 && a.values[0] === true) return t(`action.${a.do}`, { attribute });
    const values = a.values.map((v) => words.value(a.attr, v)).join(` ${words.or} `);
    return t(`action.${a.do}Value`, { attribute, values });
  };
  const rule = (r: Rule): string => {
    const effect = r.actions.map((a, i) => (i ? lower(action(a)) : action(a))).join(", ");
    return r.when.k === "lit" && r.when.v === true ? effect : t("rule", { when: expr(r.when), effect: lower(effect) });
  };
  const values = (a: Attribute): string => {
    switch (a.type) {
      case "boolean":
        return `${t("yes")} · ${t("no")}`.toLowerCase();
      case "enum":
      case "multiEnum":
        return a.options.length > 3
          ? t("options", { count: a.options.length })
          : a.options.map((o) => o.label ?? o.id).join(" · ");
      case "string":
        return t("text");
      default:
        return `${number.format(a.min)}–${number.format(a.max)}${a.type === "quantity" ? ` ${a.unit}` : ""}`;
    }
  };
  /** What an element is called in a list or in the panel's head. */
  const title = (ref: ElementRef): string => {
    if (ref.kind === "attribute" || ref.kind === "formula") return words.name(ref.id);
    if (ref.kind === "module")
      return ref.id === LOOSE ? t("loose") : (model.modules.find((m) => m.id === ref.id)?.label ?? spoken(ref.id));
    if (ref.kind === "rule") {
      const r = model.rules.find((x) => x.id === ref.id);
      return r ? rule(r) : ref.id;
    }
    const c = model.constraints.find((x) => x.id === ref.id);
    return (c && textIn(c.message, locale)) || ref.id;
  };
  /** An element's name alone, short enough for a list: a Rule's and a Constraint's too, whose title is a sentence. */
  const called = (ref: ElementRef): string => {
    const list = { rule: model.rules, constraint: model.constraints }[ref.kind as "rule" | "constraint"];
    const element = list?.find((x) => x.id === ref.id);
    return element ? calledOf(element) : list ? spoken(ref.id) : title(ref);
  };
  /** What an element is, for the line over its title: with its name when the title is a sentence. */
  const kind = (ref: ElementRef): string =>
    ref.kind === "rule" || ref.kind === "constraint"
      ? `${t(`kind.${ref.kind}`)} · ${called(ref)}`
      : t(`kind.${ref.kind}`);
  /** What a link says, the same on every map: «se», «allora propone», «limita», «calcola», «attiva». */
  const link = (e: GraphEdge): string => {
    if (e.kind === "switches") return t("link.switches");
    if (e.kind === "reads") return t(`link.${e.target.kind as "rule" | "constraint" | "formula"}`);
    const acts = model.rules.find((r) => r.id === e.source.id)?.actions.filter((a) => a.attr === e.target.id) ?? [];
    return t("link.then", { does: [...new Set(acts.map((a) => t(`link.${a.do}`)))].join(", ") });
  };
  /** The part of it the map always shows beside a Rule or a Constraint: «se», «allora», «limita». */
  const cue = (e: GraphEdge): FlowEdgeItem["cue"] =>
    e.kind === "changes"
      ? { at: "from", word: t("cue.then") }
      : e.kind === "reads" && e.target.kind !== "formula"
        ? { at: "to", word: t(`link.${e.target.kind as "rule" | "constraint"}`) }
        : undefined;
  const column = (title: ColumnTitle) => t(`column.${title}`);
  return {
    link,
    cue,
    column,
    expr,
    action,
    rule,
    values,
    title,
    called,
    kind,
    name: words.name,
    option: words.value,
  };
}

export type ModelWords = ReturnType<typeof modelWords>;

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
