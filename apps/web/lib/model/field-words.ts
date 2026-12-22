import { textIn } from "@cpq-platform/engine";
import type { useTranslations } from "next-intl";
import type { Attribute } from "./graph";
import type { MapWords, ModelWords, Rule } from "./words";

type Value = Record<string, unknown>;
type CompareWords = ReturnType<typeof useTranslations<"Compare">>;
/** One element before and after, from two versions of a product or two of its pack. */
export interface FieldChange {
  id: string;
  kind: string;
  change: "added" | "modified" | "removed";
  fields?: string[];
  before?: unknown;
  after?: unknown;
}
interface Option {
  id: string;
  label?: string;
}

/** An element's fields in a modeler's words, before and after. Never the name of a field in the code, nor its JSON. */
export function fieldWords(words: ModelWords, wordsBefore: ModelWords, t: CompareWords, tm: MapWords, locale: string) {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 6, useGrouping: "always" });
  const money = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, useGrouping: "always" });
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 });
  const text = (w: ModelWords, c: FieldChange, field: string, element: unknown): string => {
    const v = (element as Value | null)?.[field];
    if (v === undefined || v === null) return "—";
    if (field === "when" || field === "expr" || field === "quantity") {
      const expr = v as Rule["when"];
      return expr.k === "lit" && expr.v === true ? tm("always") : w.expr(expr);
    }
    if (field === "actions") return (v as Rule["actions"]).map(w.action).join(", ");
    if (field === "amount") return money.format(Number(v) / 100);
    if (field === "basisPoints" || field === "vatBasisPoints") return percent.format(Number(v) / 10_000);
    if (field === "options") return (v as { id: string; label?: string }[]).map((o) => o.label ?? o.id).join(" · ");
    if (field === "message" || field === "label") return textIn(v as string, locale) ?? "—";
    if (field === "module") return w.title({ kind: "module", id: String(v) });
    if (field === "toggle") return w.name(String(v));
    if (field === "type") return tm(`types.${v as Attribute["type"]}`);
    if (field === "severity") return tm(`severity.${v as "hard" | "soft"}`);
    if (typeof v === "boolean") return tm(v ? "yes" : "no");
    if (typeof v === "number") return number.format(v);
    if (field === "default" && typeof v === "string") return w.option(c.id, v);
    return typeof v === "string" ? v : t("changed");
  };
  const known = (key: string) => t.has(`field.${key}` as "field.name");
  return {
    known,
    /** The fields to tell: what changed, or all a new or removed element has to say. */
    of: (c: FieldChange) =>
      c.change === "modified"
        ? (c.fields ?? [])
        : Object.keys((c.after ?? c.before) as Value).filter((f) => f !== "id" && known(f)),
    name: (kind: string, field: string) => {
      if (field === "expr") return tm(kind === "constraint" ? "mustHold" : "expression");
      return known(field) ? t(`field.${field}` as "field.name") : t("field.other");
    },
    pair: (c: FieldChange, field: string): [string, string] => [
      text(wordsBefore, c, field, c.before),
      text(words, c, field, c.after),
    ],
  };
}

/** How many of a list are named before the rest is counted. */
const NAMED = 6;

/** What happened to a choice's options: «aggiunge Nero, Ottone · toglie Cromo». */
export function optionsChange(before: Option[], after: Option[], t: CompareWords): string {
  const name = (o: Option) => o.label ?? o.id;
  const names = (list: Option[]) => {
    const shown = list.slice(0, NAMED).map(name).join(", ");
    return list.length > NAMED ? t("optionsMore", { names: shown, count: list.length - NAMED }) : shown;
  };
  const was = new Map(before.map((o) => [o.id, o]));
  const is = new Set(after.map((o) => o.id));
  const added = after.filter((o) => !was.has(o.id));
  const removed = before.filter((o) => !is.has(o.id));
  const renamed = after.flatMap((o) => {
    const old = was.get(o.id);
    return old && name(old) !== name(o) ? [t("optionRenamed", { before: name(old), after: name(o) })] : [];
  });
  const parts = [
    ...(added.length ? [t("optionsAdded", { names: names(added) })] : []),
    ...(removed.length ? [t("optionsRemoved", { names: names(removed) })] : []),
    ...renamed.slice(0, NAMED),
  ];
  return parts.length ? parts.join(" · ") : t("optionsTouched");
}
