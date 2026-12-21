/**
 * Money in the studio: people type euros ("1.250,50" or "1250.50"), the engine stores integer
 * minor units as a decimal string (ADR 0007). No floats on the way.
 */
export function toMinor(input: string): string | null {
  const s = input.trim().replace(/\s/g, "");
  // The last "," or "." followed by one or two digits is the decimal separator; the others group thousands.
  const m = /^(-?)([\d.,]*?)(?:[.,](\d{1,2}))?$/.exec(s);
  if (!m?.[2]) return null;
  const whole = m[2].replace(/[.,]/g, "");
  if (!/^\d+$/.test(whole)) return null;
  const cents = (m[3] ?? "").padEnd(2, "0");
  const n = BigInt(whole) * 100n + BigInt(cents || "0");
  return `${m[1] && n !== 0n ? "-" : ""}${n}`;
}

export function formatMinor(minor: string | number, currency: string, locale: string): string {
  const n = BigInt(minor);
  const neg = n < 0n;
  const abs = neg ? -n : n;
  const units = abs / 100n;
  const cents = abs % 100n;
  // Intl takes a decimal string here, so nothing passes through a float. Thousands are always grouped, four digits
  // too ("8.412,00 €"), as the boards write money; Italian would leave "8412,00" bare.
  return new Intl.NumberFormat(locale, { style: "currency", currency, useGrouping: "always" }).format(
    `${neg ? "-" : ""}${units}.${cents.toString().padStart(2, "0")}` as unknown as number,
  );
}

/** Minor units back to what a person types: "125050" → "1250,50" (decimal comma for the input field). */
export function minorToInput(minor: string | number): string {
  const n = BigInt(minor);
  const abs = n < 0n ? -n : n;
  return `${n < 0n ? "-" : ""}${abs / 100n},${(abs % 100n).toString().padStart(2, "0")}`;
}

/** Minor units as a plain decimal with a point, for machines: "43261" → "432.61". */
export function minorToDecimal(minor: string | number): string {
  const n = BigInt(minor);
  const abs = n < 0n ? -n : n;
  return `${n < 0n ? "-" : ""}${abs / 100n}.${(abs % 100n).toString().padStart(2, "0")}`;
}
