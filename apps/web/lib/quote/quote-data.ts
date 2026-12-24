import type { DraftDocument, PriceBreakdown, SelectionValue } from "@cpq-platform/engine";
import { formatMinor } from "@/lib/model/money";
import { type PriceLineWords, priceLineLabel } from "./price-line";

/**
 * Everything the quote PDF and the preview (G4) print, built from the quote snapshot alone: no
 * clock, no database, no engine. Same snapshot and labels in, same data out.
 */
export interface QuoteData {
  code: string;
  title: string;
  issuer: string;
  /** The issuer's VAT number, when it had set one (C9). */
  issuerVat: string | null;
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
  /**
   * With more than one position (ADR 0021): each in a line, its measures and choices in words, its quantity and its
   * net amount; the totals below are theirs. Empty for a quote of one position, which prints as it always has.
   */
  positions: { number: number; product: string; summary: string; quantity: number; amount: string }[];
  /** Extra items (transport, fitting): each with its quantity and its amount of one, before VAT. */
  extras: { label: string; quantity: number; amount: string }[];
  /**
   * A quote of one position ordered more than once: the lines above are for one piece, so the sheet says how many
   * (the price of one, × pieces, the quantity discount) before the net. Null for one piece or several positions.
   */
  pieces: { unit: string; count: number; tierDiscount: string | null } | null;
  /** The VAT rate, "22 %"; null when the quote does not say it (older snapshots). */
  vatRate: string | null;
  /** The linked customer, a line each: name, VAT number or tax code, address, email. Empty when none is linked. */
  customer: string[];
  /** The day the offer runs out, once it has been sent; null before (it runs from the day it is sent). */
  validUntil: string | null;
  net: string;
  vat: string;
  gross: string;
}

export interface QuoteSnapshot {
  code: string;
  title: string;
  issuer: {
    name: string;
    vatNumber?: string;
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
  positions?: {
    number: number;
    quantity: number;
    productName: string;
    evaluation: { values: Record<string, SelectionValue> };
    breakdown: PriceBreakdown;
    document: DraftDocument;
  }[];
  totals?: { net: string; vat: string; gross: string };
  extras?: { label: string; quantity: number; amount: string }[];
  vatBasisPoints?: number;
  customer?: {
    name: string;
    vatNumber: string | null;
    taxCode: string | null;
    email: string | null;
    address: string | null;
    postalCode: string | null;
    city: string | null;
  } | null;
  expiresAt?: Date | null;
}

export function quoteData(
  q: QuoteSnapshot,
  locale: string,
  words: { yes: string; no: string } & Partial<PriceLineWords>,
): QuoteData {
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
    issuerVat: q.issuer.vatNumber ?? null,
    brand: q.issuer.brand ?? null,
    product: q.productName,
    version: q.versionNumber,
    configurationCode: q.configurationCode,
    // The day alone, read as UTC: the same words wherever it is printed.
    priceDate: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(q.priceDate)),
    issuedAt: q.createdAt,
    versionHash: q.documentSha256.slice(0, 12),
    values,
    // Each line with its working when the words for it are given (F5.1.7): "Lamelle orientabili · 18 pz".
    lines: q.breakdown.lines.map((l) => ({
      label:
        words.pieces && words.surcharge && words.discount
          ? priceLineLabel(l, locale, { pieces: words.pieces, surcharge: words.surcharge, discount: words.discount })
          : l.label,
      amount: money(l.amount),
    })),
    positions:
      (q.positions?.length ?? 0) > 1
        ? (q.positions ?? []).map((p) => ({
            number: p.number,
            product: p.productName,
            summary: quoteSummary(p, locale),
            quantity: p.quantity,
            amount: money((BigInt(p.breakdown.net) * BigInt(p.quantity)).toString()),
          }))
        : [],
    extras: (q.extras ?? []).map((e) => ({ label: e.label, quantity: e.quantity, amount: money(e.amount) })),
    pieces: piecesOf(q, money),
    vatRate:
      q.vatBasisPoints === undefined
        ? null
        : `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(q.vatBasisPoints / 100)} %`,
    customer: customerLines(q.customer ?? null),
    validUntil: q.expiresAt
      ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(q.expiresAt)
      : null,
    net: money(q.totals?.net ?? q.breakdown.net),
    vat: money(q.totals?.vat ?? q.breakdown.vat),
    gross: money(q.totals?.gross ?? q.breakdown.gross),
  };
}

/**
 * A position in a line, under its product's name (board G4: "4.000 × 3.500 · autoportante · RAL 7016"): the measures,
 * then each choice once, the extras that are there by name, the notes. Whole numbers of pieces carry their name; the
 * quantity has its own column. Every choice with its label is in the PDF.
 */
export function quoteSummary(q: Pick<QuoteSnapshot, "evaluation" | "document" | "breakdown">, locale: string): string {
  const n = new Intl.NumberFormat(locale, { useGrouping: "always" });
  const quantity = q.document.priceLists.find((l) => l.id === q.breakdown.priceListId)?.quantityAttr;
  const sizes: string[] = [];
  const words: string[] = [];
  let unit = "";
  for (const def of q.document.model.attributes) {
    const v = q.evaluation.values[def.id];
    if (v === undefined || def.id === quantity) continue;
    const label = def.label ?? def.id;
    const option = (o: string) => ("options" in def ? (def.options.find((x) => x.id === o)?.label ?? o) : o);
    if (v === true) words.push(label);
    else if (typeof v === "number") {
      if (def.type === "integer" && (def.min ?? 0) <= 1) words.push(`${label} ${n.format(v)}`);
      else sizes.push(n.format(v));
      if (def.type === "quantity") unit = def.unit;
    } else if (Array.isArray(v)) words.push(...v.map(option));
    else if (typeof v === "string" && v.trim()) words.push(def.type === "string" ? `${label}: ${v.trim()}` : option(v));
  }
  const measures = `${sizes.join(" × ")} ${unit}`.trim();
  return [...new Set([measures, ...words])].filter(Boolean).join(" · ");
}

/** One position bought N times: its lines are for one piece (the model's quantity times the position's). */
function piecesOf(q: QuoteSnapshot, money: (m: string) => string): QuoteData["pieces"] {
  if ((q.positions?.length ?? 0) > 1) return null;
  const times = q.positions?.[0]?.quantity ?? 1;
  const count = q.breakdown.quantity * times;
  if (count <= 1) return null;
  const tier = BigInt(q.breakdown.tierDiscount) * BigInt(times);
  return { unit: money(q.breakdown.unitNet), count, tierDiscount: tier === 0n ? null : money(tier.toString()) };
}

/** The customer as an addressee: name; VAT number or tax code; street; postcode and city; email. */
function customerLines(c: QuoteSnapshot["customer"]): string[] {
  if (!c) return [];
  const place = [c.postalCode, c.city].filter(Boolean).join(" ");
  return [c.name, c.vatNumber ?? c.taxCode, c.address, place, c.email].filter((x): x is string => Boolean(x));
}
