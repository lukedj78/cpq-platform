import type { DataTableCell, DataTableColumn } from "@cpq-platform/services";

/** "codice · nome · supplemento %": a table's columns as D18 lists them, with their unit. */
export const columnsLine = (columns: DataTableColumn[]) =>
  columns.map((c) => (c.unit ? `${c.label} ${c.unit}` : c.label)).join(" · ");

/** A cell as the table shows it: numbers in the locale, yes/no as words. */
export function cellText(
  cell: DataTableCell,
  locale: string,
  yes: string,
  no: string,
  type?: DataTableColumn["type"],
): string {
  if (cell === null) return "";
  if (typeof cell === "boolean") return cell ? yes : no;
  if (typeof cell === "number")
    return new Intl.NumberFormat(
      locale,
      type === "amount" ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 6 },
    ).format(cell);
  return cell;
}

/** What a person typed into a number cell: "4,82" or "4.82" → 4.82; null when it is not a number. */
export function parseNumber(text: string, integer: boolean): number | null {
  const s = text.trim().replace(/\s/g, "").replace("−", "-").replace(",", ".");
  if (!(integer ? /^-?\d+$/ : /^-?\d+(\.\d+)?$/).test(s)) return null;
  return Number(s);
}

/** A table as CSV (D29 «Esporta»): column ids on the first line, numbers with a dot, yes/no as true/false. */
export function toCsv(columns: DataTableColumn[], rows: DataTableCell[][]): string {
  const quote = (v: string) => (/[",\n;]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);
  return [columns.map((c) => quote(c.id)), ...rows.map((r) => r.map((v) => quote(v === null ? "" : String(v))))]
    .map((line) => line.join(","))
    .join("\n");
}

/** A snake_case name for the model from a label: "Colori RAL" → "colori_ral". */
export function nameOf(label: string): string {
  const s = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
  return /^[a-z]/.test(s) ? s : `t_${s}`.replace(/_+$/, "");
}
