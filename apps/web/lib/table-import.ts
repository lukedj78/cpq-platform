import type { DataTableCell, DataTableColumn } from "@cpq-platform/services";
import { nameOf } from "./data-table";

/** A cell as the spreadsheet gives it. */
export type SheetCell = string | number | boolean | Date | null | undefined;

/** What a sheet column becomes (D19): a column of the table, or left out. */
export type ColumnPlan =
  | { skip: true }
  | { skip?: false; id: string; label: string; type: DataTableColumn["type"]; key?: "exact" | "upTo"; unit?: string };

const YES = new Set(["sì", "si", "yes", "true", "vero", "x", "1"]);
const NO = new Set(["no", "false", "falso", "", "0"]);

/** A cell read as the column's type; undefined when it cannot be. Same cell, same answer. */
export function readCell(cell: SheetCell, type: DataTableColumn["type"]): DataTableCell | undefined {
  if (cell instanceof Date) cell = cell.toISOString().slice(0, 10);
  if (type === "text") {
    if (cell === null || cell === undefined) return null;
    const s = String(cell).trim();
    return s || null;
  }
  if (type === "boolean") {
    if (typeof cell === "boolean") return cell;
    const s = String(cell ?? "")
      .trim()
      .toLowerCase();
    return YES.has(s) ? true : NO.has(s) ? false : undefined;
  }
  if (typeof cell === "number") {
    if (type === "integer" && !Number.isInteger(cell)) return undefined;
    if (type === "amount" && Math.abs(cell * 100 - Math.round(cell * 100)) > 1e-6) return undefined;
    return cell;
  }
  const s = String(cell ?? "")
    .trim()
    .replace(/\s/g, "")
    .replace("−", "-")
    .replace(",", ".");
  const shape = type === "integer" ? /^-?\d+$/ : type === "amount" ? /^-?\d+(\.\d{1,2})?$/ : /^-?\d+(\.\d+)?$/;
  if (!shape.test(s)) return undefined;
  return Number(s);
}

/** The type a column's cells suggest: numbers (whole or not), yes/no, else text. */
export function guessType(cells: SheetCell[]): DataTableColumn["type"] {
  const filled = cells.filter((c) => c !== null && c !== undefined && String(c).trim() !== "");
  if (filled.length === 0) return "text";
  const share = (type: DataTableColumn["type"]) =>
    filled.filter((c) => readCell(c, type) !== undefined).length / filled.length;
  if (filled.every((c) => typeof c === "boolean")) return "boolean";
  // Mostly numbers: the few that are not are rows to fix (D19: «2 righe non numeriche»), not text.
  if (share("integer") >= 0.9) return "integer";
  if (share("decimal") >= 0.9) return "decimal";
  return "text";
}

/** D19's first reading: each sheet column named from its header, typed from its cells; the first is the key. */
export function planColumns(header: SheetCell[], body: SheetCell[][]): ColumnPlan[] {
  const taken = new Set<string>();
  return header.map((h, i) => {
    const label = String(h ?? "").trim() || `colonna ${i + 1}`;
    let id = nameOf(label);
    for (let n = 2; taken.has(id); n++) id = `${nameOf(label)}_${n}`;
    taken.add(id);
    const guessed = guessType(body.map((r) => r[i]));
    // A number column headed with a currency is money: the quote's extra items read it (F5.2.5).
    const type = guessed === "decimal" && /[€$£]|eur|chf|importo|prezzo|costo/i.test(label) ? "amount" : guessed;
    return { id, label, type, ...(i === 0 && type !== "boolean" ? { key: "exact" as const } : {}) };
  });
}

export interface ImportResult {
  columns: DataTableColumn[];
  rows: DataTableCell[][];
  /** Rows that cannot be read, as the sheet numbers them (header = 1), each with the columns that failed. */
  skipped: { row: number; columns: string[] }[];
}

/** The sheet's rows through the plan; a row with a cell that does not fit is left out and named, never guessed. */
export function applyPlan(plan: ColumnPlan[], body: SheetCell[][]): ImportResult {
  const used = plan.flatMap((p, i) => (p.skip ? [] : [{ p, i }]));
  const columns: DataTableColumn[] = used.map(({ p }) => ({
    id: p.id,
    label: p.label,
    type: p.type,
    ...(p.key ? { key: p.key } : {}),
    ...(p.unit ? { unit: p.unit } : {}),
  }));
  const rows: DataTableCell[][] = [];
  const skipped: ImportResult["skipped"] = [];
  body.forEach((line, r) => {
    if (line.every((c) => c === null || c === undefined || String(c).trim() === "")) return;
    const bad: string[] = [];
    const cells = used.map(({ p, i }) => {
      const v = readCell(line[i], p.type);
      if (v === undefined || (p.type !== "text" && v === null) || (p.key && v === null)) bad.push(p.label);
      return v ?? null;
    });
    if (bad.length) skipped.push({ row: r + 2, columns: bad });
    else rows.push(cells);
  });
  return { columns, rows, skipped };
}
