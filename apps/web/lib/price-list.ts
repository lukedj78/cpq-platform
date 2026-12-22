import type { PriceListRow } from "@cpq-platform/services";

type T = (key: string, values?: Record<string, string | number>) => string;

/** "1 gen 2027" from an ISO day, in the page's language, the day as written (no time zone shift). */
export const listDay = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );

/** A percentage in basis points as people write it: −3500 → "−35 %", 1250 → "+12,5 %". */
export const percent = (bp: number, locale: string) =>
  `${bp < 0 ? "−" : bp > 0 ? "+" : ""}${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(Math.abs(bp) / 100)} %`;

/** D30's «Validità»: from a day, until a day, both, or always. */
export function validity(r: Pick<PriceListRow, "validFrom" | "validTo">, locale: string, t: T) {
  if (r.validFrom && r.validTo)
    return t("validBetween", { from: listDay(r.validFrom, locale), to: listDay(r.validTo, locale) });
  if (r.validFrom) return t("validFrom", { from: listDay(r.validFrom, locale) });
  if (r.validTo) return t("validTo", { to: listDay(r.validTo, locale) });
  return t("validAlways");
}

/** D30's «Applicato a»: what the list does, in a few words. */
export function appliedTo(r: PriceListRow, locale: string, t: T) {
  if (r.status === "expired") return t("applied.history");
  if (r.rate)
    return t("applied.rate", {
      rate: new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(r.rate.numerator / r.rate.denominator),
    });
  if (r.baseListId && r.basisPoints !== 0) return t("applied.onBase", { percent: percent(r.basisPoints, locale) });
  if (r.audience === "assigned") return t("applied.customers", { count: r.customers });
  return r.basisPoints === 0
    ? t("applied.everyone")
    : t("applied.percent", { percent: percent(r.basisPoints, locale) });
}

export const statusVariant = { active: "success", expired: "neutral", draft: "warning" } as const;
