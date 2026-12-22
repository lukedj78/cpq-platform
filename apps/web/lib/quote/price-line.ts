/**
 * A price line as people read it (board G27's price detail: "Lamelle orientabili · 18 pz", "RAL 7016 · maggiorazione
 * 8%"). The engine writes each line's working in `detail`, deterministically: "<billed> × <amount> / <divisor>" for a
 * per-unit price, "<basis points> bp of <base>" for a percentage. This reads that working back; the amounts are the
 * engine's, never recomputed. Measures are in millimetres (ADR 0003): a divisor of 1 000 bills metres, of 1 000 000
 * square metres, of 1 pieces. Any other line keeps its label alone.
 */
export interface PriceLineWords {
  /** "pz" */
  pieces: string;
  /** "maggiorazione" */
  surcharge: string;
  /** "sconto" */
  discount: string;
}

const PER_UNIT = /^(\d+) × -?\d+ \/ (\d+)$/;
const PERCENT = /^(-?\d+) bp of -?\d+$/;

export function priceLineLabel(l: { label: string; detail?: string }, locale: string, words: PriceLineWords): string {
  const what = priceLineDetail(l.detail, locale, words);
  return what ? `${l.label} · ${what}` : l.label;
}

export function priceLineDetail(detail: string | undefined, locale: string, words: PriceLineWords): string | null {
  if (!detail) return null;
  const unit = detail.match(PER_UNIT);
  if (unit) {
    const billed = Number(unit[1]);
    const divisor = Number(unit[2]);
    const n = (x: number, digits: number) =>
      new Intl.NumberFormat(locale, { maximumFractionDigits: digits, useGrouping: "always" }).format(x);
    if (divisor === 1) return billed === 1 ? null : `${n(billed, 0)} ${words.pieces}`;
    if (divisor === 1000) return `${n(billed / 1000, 2)} m`;
    if (divisor === 1_000_000) return `${n(billed / 1_000_000, 2)} m²`;
    return null;
  }
  const pct = detail.match(PERCENT);
  if (pct) {
    const bp = Number(pct[1]);
    const share = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(Math.abs(bp) / 100);
    return `${bp < 0 ? words.discount : words.surcharge} ${share}%`;
  }
  return null;
}
