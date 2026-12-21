import type { DraftDocument, PriceBreakdown, SelectionValue } from "@cpq-platform/engine";
import { formatMinor } from "@/lib/model/money";

/**
 * Everything the quote PDF and the preview (G4) print, built from the quote snapshot alone: no
 * clock, no database, no engine. Same snapshot and labels in, same data out.
 */
export interface QuoteData {
  code: string;
  title: string;
  issuer: string;
  /** The issuer's brand as it stood when the quote was issued (C38), or null for the platform's look. */
  brand: { primary: string | null; logo: string | null; hidePlatformName: boolean } | null;
  product: string;
  version: number;
  configurationCode: string;
  priceDate: string;
  issuedAt: Date;
  /** Short hash of the version document, printed so anyone can check which version priced it. */
  versionHash: string;
  values: { label: string; value: string }[];
  lines: { label: string; amount: string }[];
  net: string;
  vat: string;
  gross: string;
}

export interface QuoteSnapshot {
  code: string;
  title: string;
  issuer: {
    name: string;
    brand?: { primary: string | null; logo: string | null; hidePlatformName: boolean };
  };
  productName: string;
  versionNumber: number;
  configurationCode: string;
  priceDate: string;
  createdAt: Date;
  documentSha256: string;
  evaluation: { values: Record<string, SelectionValue> };
  breakdown: PriceBreakdown;
  document: DraftDocument;
}

export function quoteData(q: QuoteSnapshot, locale: string, words: { yes: string; no: string }): QuoteData {
  const money = (m: string) => formatMinor(m, q.breakdown.currency, locale);
  const show = (id: string, v: SelectionValue): string => {
    const def = q.document.model.attributes.find((a) => a.id === id);
    const option = (o: string) => (def && "options" in def ? (def.options.find((x) => x.id === o)?.label ?? o) : o);
    if (typeof v === "boolean") return v ? words.yes : words.no;
    if (Array.isArray(v)) return v.map(option).join(", ");
    if (typeof v === "number") {
      const n = new Intl.NumberFormat(locale, { useGrouping: "always" }).format(v);
      return def?.type === "quantity" ? `${n} ${def.unit}` : n;
    }
    return option(v);
  };
  // Attribute order of the model, so the page reads like the configurator.
  const values = q.document.model.attributes
    .filter((a) => q.evaluation.values[a.id] !== undefined)
    .map((a) => ({ label: a.label ?? a.id, value: show(a.id, q.evaluation.values[a.id] as SelectionValue) }));
  return {
    code: q.code,
    title: q.title,
    issuer: q.issuer.name,
    brand: q.issuer.brand ?? null,
    product: q.productName,
    version: q.versionNumber,
    configurationCode: q.configurationCode,
    priceDate: q.priceDate,
    issuedAt: q.createdAt,
    versionHash: q.documentSha256.slice(0, 12),
    values,
    lines: q.breakdown.lines.map((l) => ({ label: l.label, amount: money(l.amount) })),
    net: money(q.breakdown.net),
    vat: money(q.breakdown.vat),
    gross: money(q.breakdown.gross),
  };
}
