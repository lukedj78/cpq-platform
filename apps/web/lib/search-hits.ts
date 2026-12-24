import type { SearchResults } from "@cpq-platform/services";
import type { IconName } from "@cpq-platform/ui/components/icon";
import { formatMinor } from "@/lib/model/money";
import { calledOf } from "@/lib/model/names";
import { productCode } from "@/lib/product-code";

export type HitKind = "products" | "quotes" | "configurations" | "customers" | "rules";
/** In the order the boards list them. */
export const hitKinds: HitKind[] = ["products", "quotes", "configurations", "customers", "rules"];

export interface Hit {
  id: string;
  kind: HitKind;
  title: string;
  detail: string;
  /** Found by its own words, not only by its product's. */
  own: boolean;
  href: string;
}

export const hitIcons: Record<HitKind, IconName> = {
  products: "package",
  quotes: "file-text",
  configurations: "list",
  customers: "users",
  rules: "workflow",
};

/** What a modeler calls a rule, after its number when it has one: r_07 → «R-07 montante centrale». */
const ruleName = ({ id, label }: { id: string; label: string | null }) => {
  const code = /^[a-z]_\d+$/.test(id) ? id.toUpperCase().replace("_", "-") : null;
  if (!label) return code ?? calledOf({ id });
  return code && !label.startsWith(code) ? `${code} ${label}` : label;
};

type Words = {
  version: (number: number) => string;
  draft: (number: number) => string;
  widget: string;
  locale: string;
};

/** What a search found as rows: what each is called, what tells it from the others, and its page. */
export function hitsOf(r: SearchResults, w: Words): Hit[] {
  return [
    ...r.products.map((p) => ({
      id: p.id,
      kind: "products" as const,
      own: true,
      title: p.name,
      detail: p.published
        ? `${w.version(p.published)} · ${p.configurator}`
        : p.draft
          ? w.draft(p.draft)
          : p.configurator,
      href: `/app/products/${p.id}`,
    })),
    ...r.quotes.map((q) => ({
      id: q.id,
      kind: "quotes" as const,
      own: true,
      title: q.code,
      detail: `${q.title} · ${formatMinor(q.gross, q.currency, w.locale)}`,
      href: `/app/quotes/${q.id}`,
    })),
    ...r.configurations.map((c) => ({
      id: c.id,
      kind: "configurations" as const,
      own: c.own,
      title: c.code,
      detail: c.source === "widget" ? `${productCode(c.productKey)} · ${w.widget}` : productCode(c.productKey),
      href: `/app/configurations/${c.id}`,
    })),
    ...r.customers.map((c) => ({
      id: c.id,
      kind: "customers" as const,
      own: true,
      title: c.name,
      detail: c.email ?? "",
      href: `/app/customers/${c.id}`,
    })),
    ...r.rules.map((x) => ({
      id: `${x.productId}:${x.kind}:${x.id}`,
      kind: "rules" as const,
      own: x.own,
      title: ruleName(x),
      detail: productCode(x.productKey),
      href: `/app/products/${x.productId}/${x.kind === "rule" ? "rules" : "constraints"}/${encodeURIComponent(x.id)}`,
    })),
  ];
}
