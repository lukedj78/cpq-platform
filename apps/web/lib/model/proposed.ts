import type { DraftDocument, Expr, ModelCommand } from "@cpq-platform/engine";
import { writeExpression } from "@cpq-platform/engine";
import type { useTranslations } from "next-intl";
import { exprText } from "./expr-text";
import { formatMinor } from "./money";
import { spoken } from "./names";
import type { ModelWords } from "./words";

/** The «AiReview» messages, from the browser's hook or the server's. */
export type ReviewWords = ReturnType<typeof useTranslations<"AiReview">>;

export type ProposedKind =
  | "module"
  | "attribute"
  | "option"
  | "rule"
  | "constraint"
  | "formula"
  | "table"
  | "priceList"
  | "priceRule"
  | "product"
  | "model";

/** Which kind of element a change is about (board F3's first column). */
export function kindOf(c: ModelCommand): ProposedKind {
  const [head] = c.type.split(".") as [string];
  return head === "visual" || head === "drawing" ? "model" : (head as ProposedKind);
}

type Element = Record<string, unknown> & { id: string };

/** The element a change adds or alters, as the command carries it; null when it only names one to take away. */
function carried(c: ModelCommand): Element | null {
  switch (c.type) {
    case "module.add":
    case "module.update":
      return c.module;
    case "attribute.add":
    case "attribute.update":
      return c.attribute;
    case "option.add":
      return c.option;
    case "constraint.add":
    case "constraint.update":
      return c.constraint;
    case "rule.add":
    case "rule.update":
      return c.rule;
    case "formula.add":
    case "formula.update":
      return c.formula;
    case "table.add":
    case "table.update":
      return c.table;
    case "priceList.add":
    case "priceList.update":
      return c.priceList;
    case "priceRule.add":
    case "priceRule.update":
      return c.rule;
    default:
      return null;
  }
}

/** The same element as the draft has it now, for a change that alters or takes it away. */
function current(c: ModelCommand, { model, priceLists }: DraftDocument): Element | null {
  if (c.type.endsWith(".add")) return null;
  const id = carried(c)?.id ?? ("id" in c ? c.id : undefined);
  const of = (xs: readonly { id: string }[]) => (xs.find((x) => x.id === id) as Element | undefined) ?? null;
  switch (kindOf(c)) {
    case "module":
      return of(model.modules);
    case "attribute":
      return of(model.attributes);
    case "option": {
      const a = "attribute" in c ? model.attributes.find((x) => x.id === c.attribute) : undefined;
      return a && "options" in a ? of(a.options) : null;
    }
    case "rule":
      return of(model.rules);
    case "constraint":
      return of(model.constraints);
    case "formula":
      return of(model.formulas);
    case "table":
      return of(model.tables ?? []);
    case "priceList":
      return of(priceLists);
    case "priceRule":
      return of(priceLists.find((p) => "priceList" in c && p.id === c.priceList)?.rules ?? []);
    default:
      return null;
  }
}

/**
 * What a proposed change says, on one line, and what it replaces (F4.5, board F3). `after` is the model with every
 * proposal in it: a Module names the attributes that come with it, a Rule the attributes it is about.
 */
export function describeProposal(
  c: ModelCommand,
  now: DraftDocument,
  after: DraftDocument,
  { t, words, locale }: { t: ReviewWords; words: ModelWords; locale: string },
): { text: string; before: string | null } {
  const money = (amount: unknown, list: string | undefined) => {
    const currency = [...after.priceLists, ...now.priceLists].find((p) => p.id === list)?.currency ?? "EUR";
    return formatMinor(String(amount), currency, locale);
  };
  const say = (kind: ProposedKind, e: Element, doc: DraftDocument): string => {
    switch (kind) {
      case "module": {
        const own = doc.model.attributes.filter((a) => a.module === e.id).map((a) => a.id);
        return own.length ? t("detail.module", { count: own.length, names: own.join(", ") }) : e.id;
      }
      case "attribute":
        return words.values(e as Parameters<ModelWords["values"]>[0]);
      case "rule": {
        const r = e as Parameters<ModelWords["rule"]>[0];
        const does = r.actions.map(words.action).join(", ");
        return `${exprText(r.when, locale)} ⇒ ${does.charAt(0).toLowerCase()}${does.slice(1)}`;
      }
      case "constraint":
      case "formula":
        return exprText(e.expr as Expr, locale);
      case "table":
        return t("detail.table", { rows: (e.rows as unknown[]).length, columns: (e.columns as unknown[]).length });
      case "priceList":
        return t("detail.priceList", { currency: String(e.currency), count: (e.rules as unknown[]).length });
      case "priceRule": {
        const list = "priceList" in c && typeof c.priceList === "string" ? c.priceList : undefined;
        const when = e.when ? `${exprText(e.when as Expr, locale)} ⇒ ` : "";
        if (e.type === "percent")
          return `${when}${new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }).format(Number(e.basisPoints) / 10_000)}`;
        if (e.type === "perUnit")
          return `${when}${money(e.amount, list)} × ${exprText(e.quantity as Expr, locale)}${Number(e.divisor) === 1 ? "" : ` ÷ ${new Intl.NumberFormat(locale).format(Number(e.divisor))}`}`;
        return `${when}${money(e.amount, list)}`;
      }
      default:
        return typeof e.label === "string" ? e.label : spoken(e.id);
    }
  };
  const kind = kindOf(c);
  const was = current(c, now);
  const is = carried(c);
  const before = was ? say(kind, was, now) : null;
  if (is) {
    const text = say(kind, is, after);
    return { text, before: before === text ? null : before };
  }
  if (c.type === "product.rename") return { text: c.label, before: now.model.label };
  if (c.type.endsWith(".remove")) return { text: t("detail.remove"), before };
  return { text: t("detail.model"), before: null };
}

/** What a person can change in a proposal before accepting it: its name, its expression as text, its figures. */
export interface EditableProposal {
  label?: string;
  expression?: { text: string; yields: "number" | "boolean" };
  min?: number;
  max?: number;
  /** Minor units. */
  amount?: string;
}

const expressionKey = (c: ModelCommand): "when" | "expr" | "quantity" | null => {
  const e = carried(c);
  if (!e) return null;
  const kind = kindOf(c);
  if (kind === "rule") return "when";
  if (kind === "constraint" || kind === "formula") return "expr";
  return kind === "priceRule" ? (e.type === "perUnit" ? "quantity" : e.when ? "when" : null) : null;
};

export function editable(c: ModelCommand): EditableProposal | null {
  const e = carried(c);
  if (!e) return null;
  const at = expressionKey(c);
  return {
    label: typeof e.label === "string" ? e.label : "",
    ...(at
      ? {
          expression: {
            text: writeExpression(e[at] as Expr),
            yields: at === "when" || kindOf(c) === "constraint" ? "boolean" : "number",
          },
        }
      : {}),
    ...(typeof e.min === "number" && typeof e.max === "number" ? { min: e.min, max: e.max } : {}),
    ...(kindOf(c) === "priceRule" && "amount" in e ? { amount: String(e.amount) } : {}),
  };
}

/** The change with what the person wrote in it; everything else stays as eve proposed it. */
export function withEdit(
  c: ModelCommand,
  edit: { label?: string; expr?: Expr; min?: number; max?: number; amount?: string },
): ModelCommand {
  const e = carried(c);
  if (!e) return c;
  const at = expressionKey(c);
  const next: Record<string, unknown> = { ...e };
  if (edit.label) next.label = edit.label;
  if (at && edit.expr) next[at] = edit.expr;
  if (edit.min !== undefined) next.min = edit.min;
  if (edit.max !== undefined) next.max = edit.max;
  if (edit.amount !== undefined) next.amount = edit.amount;
  const slot = Object.entries(c).find(([, v]) => v === e)?.[0];
  return slot ? ({ ...c, [slot]: next } as ModelCommand) : c;
}

/** A passage cut at the words it is quoted for: whole when they are not found as written. */
export function aroundQuote(text: string, quote: string): { before: string; quote: string; after: string } | null {
  // The service compares without Markdown marks, case or line ends (eve-proposals.ts): so does this.
  const words = quote
    .split(/[\s|*_`#]+/)
    .filter(Boolean)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (words.length === 0) return null;
  const m = new RegExp(words.join("[\\s|*_`#]+"), "i").exec(text);
  if (!m) return null;
  return { before: text.slice(0, m.index), quote: m[0], after: text.slice(m.index + m[0].length) };
}
