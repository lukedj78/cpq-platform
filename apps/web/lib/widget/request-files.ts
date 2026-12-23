import type { SiteRequestNotice } from "@cpq-platform/services";
import { formatMinor } from "@/lib/model/money";

/** A choice as the request's files print it: the attribute's id and label, the value as stored and as read. */
export interface RequestChoice {
  id: string;
  label: string;
  /** As the engine holds it: an option's id, a number in the model's unit, true or false. */
  value: string;
  /** As a person reads it: the option's label, the number with its unit. */
  text: string;
}

/** Every value the engine gives the configuration, in the model's order, as the configurator lists them. */
export function requestChoices(
  n: Pick<SiteRequestNotice, "document" | "values">,
  locale: string,
  words: { yes: string; no: string },
): RequestChoice[] {
  const number = new Intl.NumberFormat(locale, { useGrouping: "always" });
  return n.document.model.attributes
    .filter((a) => n.values[a.id] !== undefined)
    .map((a) => {
      const v = n.values[a.id];
      const option = (o: string) => ("options" in a ? (a.options.find((x) => x.id === o)?.label ?? o) : o);
      const raw = Array.isArray(v) ? v.join("|") : String(v);
      const text =
        typeof v === "boolean"
          ? v
            ? words.yes
            : words.no
          : Array.isArray(v)
            ? v.map(option).join(", ")
            : typeof v === "number"
              ? `${number.format(v)}${a.type === "quantity" ? ` ${a.unit}` : ""}`
              : option(String(v));
      return { id: a.id, label: a.label ?? a.id, value: raw, text };
    });
}

/** One field as RFC 4180 writes it: quoted when it holds a comma, a quote or a line break. */
function field(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  // A cell starting with = + - @ is read as a formula by spreadsheets: a quote in front keeps it text.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** The CSV's columns, fixed whatever the product, so a management system maps them once. */
export const REQUEST_CSV_COLUMNS = [
  "request_id",
  "received_at",
  "configuration_code",
  "product_key",
  "product_name",
  "model_version",
  "model_sha256",
  "customer_name",
  "customer_email",
  "customer_phone",
  "customer_postcode",
  "customer_message",
  "estimate_gross_minor",
  "currency",
  "attribute_id",
  "attribute_label",
  "value",
  "value_text",
] as const;

/**
 * F6.8.13: the request as CSV for a management system: one row per choice, the request's own columns repeated on each,
 * so a product with any attributes imports with the same columns. UTF-8 with a BOM and CRLF, as spreadsheets expect.
 */
export function requestCsv(n: SiteRequestNotice, choices: RequestChoice[]): string {
  const r = n.request;
  const head = [
    r.id,
    r.createdAt.toISOString(),
    r.code,
    r.productKey,
    r.productName,
    r.versionNumber,
    r.versionSha,
    r.name,
    r.email,
    r.phone,
    r.postcode,
    r.message,
    r.gross,
    r.currency,
  ];
  const rows = (choices.length ? choices : [null]).map((c) =>
    [...head, c?.id, c?.label, c?.value, c?.text].map(field).join(","),
  );
  return `\uFEFF${[REQUEST_CSV_COLUMNS.join(","), ...rows].join("\r\n")}\r\n`;
}

/** «Pergola PB-300 · 4.000 × 3.500»: the product, with the size its drawing gives when it has one. */
export function requestProductLine(n: SiteRequestNotice, locale: string): string {
  const r = n.request;
  if (!r.size) return r.productName;
  const number = new Intl.NumberFormat(locale, { useGrouping: "always" });
  return `${r.productName} · ${number.format(r.size.width)} × ${number.format(r.size.depth)}`;
}

/** The indicative estimate as the email and the PDF print it; undefined when the engine could not price it. */
export function requestEstimate(n: SiteRequestNotice, locale: string): string | undefined {
  const r = n.request;
  return r.gross !== null && r.currency ? formatMinor(r.gross, r.currency, locale) : undefined;
}
