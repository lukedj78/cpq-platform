/**
 * A number as people type it, in the page's language: "1.300" is one thousand three hundred in Italian, as the fields
 * themselves write it, and "1,5" one and a half; in English the other way round. A unit after it ("1300 mm") is left
 * out. Undefined when nothing is typed, NaN when it is no number.
 */
export function readNumber(text: string, locale: string): number | undefined {
  const s = text.replace(/\s/g, "").replace(/[a-z]+$/i, "");
  if (s === "") return text.trim() === "" ? undefined : Number.NaN;
  const comma = new Intl.NumberFormat(locale).format(1.5).includes(",");
  const grouped = comma ? /^-?\d{1,3}(\.\d{3})+(,\d*)?$/ : /^-?\d{1,3}(,\d{3})+(\.\d*)?$/;
  const bare = grouped.test(s) ? s.replaceAll(comma ? "." : ",", "") : s;
  return Number(bare.replace(",", "."));
}
