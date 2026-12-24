const units: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 86_400_000],
  ["month", 30 * 86_400_000],
  ["week", 7 * 86_400_000],
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];

/** "2 ore fa", "ieri", "3 giorni fa": the largest whole unit, words for yesterday and the like. */
export function ago(
  date: Date,
  locale: string,
  now = Date.now(),
  style: Intl.RelativeTimeFormatStyle = "long",
): string {
  const elapsed = now - date.getTime();
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style });
  for (const [unit, ms] of units) {
    if (Math.abs(elapsed) >= ms) return format.format(-Math.round(elapsed / ms), unit);
  }
  return format.format(0, "minute");
}

/** When something happened, as short as a narrow column takes it (board C21): "8 min", "1 h", then "ieri", "2 gg fa". */
export function lately(date: Date, locale: string, now = Date.now()): string {
  const elapsed = Math.max(now - date.getTime(), 0);
  if (elapsed >= 86_400_000) return daysAgo(Math.floor(elapsed / 86_400_000), locale);
  const [unit, ms] = elapsed >= 3_600_000 ? (["hour", 3_600_000] as const) : (["minute", 60_000] as const);
  const n = Math.max(Math.floor(elapsed / ms), 1);
  return new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "short" }).format(n);
}

const dayUnits = units.filter(([unit]) => unit !== "hour" && unit !== "minute");

/**
 * When a row last changed, short as a list's column writes it: "oggi 10:42" for today, then "ieri", "2 gg fa",
 * "3 sett. fa". Days count by the calendar, so last night is "ieri" however few hours ago it was.
 */
export function since(date: Date, locale: string, now = Date.now(), timeZone?: string): string {
  const day = (d: Date | number) => new Intl.DateTimeFormat("en-CA", { timeZone, dateStyle: "short" }).format(d);
  const days = Math.round((Date.parse(day(now)) - Date.parse(day(date))) / 86_400_000);
  if (days <= 0) {
    const today = new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(0, "day");
    return `${today} ${new Intl.DateTimeFormat(locale, { timeZone, timeStyle: "short" }).format(date)}`;
  }
  return daysAgo(days, locale);
}

/** `since` for a list that needs no hour (board K5): "oggi", "ieri", "3 gg fa". */
export function sinceDay(date: Date, locale: string, now = Date.now()): string {
  const day = (d: Date | number) => new Intl.DateTimeFormat("en-CA", { dateStyle: "short" }).format(d);
  return daysAgo(Math.max(Math.round((Date.parse(day(now)) - Date.parse(day(date))) / 86_400_000), 0), locale);
}

function daysAgo(days: number, locale: string): string {
  if (days <= 1) return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-days, "day");
  const format = new Intl.RelativeTimeFormat(locale, { style: "short" });
  const elapsed = days * 86_400_000;
  for (const [unit, ms] of dayUnits) {
    if (elapsed >= ms) return format.format(-Math.floor(elapsed / ms), unit);
  }
  return format.format(-days, "day");
}

/** The day something last moved, as a list's column writes it: "oggi", "ieri", then the date ("12 dic"). */
export function onDay(date: Date, locale: string, now = Date.now()): string {
  const day = (d: Date | number) => new Intl.DateTimeFormat("en-CA", { dateStyle: "short" }).format(d);
  const days = Math.round((Date.parse(day(now)) - Date.parse(day(date))) / 86_400_000);
  if (days <= 1) return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-Math.max(days, 0), "day");
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(date);
}
