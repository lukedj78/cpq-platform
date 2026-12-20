/**
 * Data tables from a spreadsheet (roadmap F1.1.10). The engine never reads a file: the caller
 * (studio, eve, MCP) turns the sheet into a grid of cells, and this pure function maps the grid
 * onto a DataTable with the columns the person chose. Same grid + same mapping = same table.
 *
 * Two layouts cover what price lists and technical sheets look like:
 * - `rows`: one row per table row; some columns are keys, some are values.
 * - `matrix`: a two-key grid; the first row holds one key's breakpoints, the first column the
 *   other's, each cell is the value (the usual price grid width × height).
 *
 * Every cell that cannot be read becomes a finding with its sheet coordinates, and the row is
 * left out: nothing is guessed.
 */
import { z } from "zod";
import { type DataTable, DataTableSchema } from "./schema.ts";

export type Cell = string | number | boolean | null | undefined;

const id = z.string().regex(/^[a-z][a-z0-9_]*$/, "ids are snake_case");
const match = z.enum(["exact", "upTo"]);
/** Zero-based column index in the grid. */
const col = z.number().int().min(0);

export const TableMappingSchema = z.discriminatedUnion("layout", [
  z.object({
    layout: z.literal("rows"),
    table: id,
    label: z.string().optional(),
    /** Zero-based index of the header row; data starts on the next row. */
    headerRow: z.number().int().min(0).default(0),
    keys: z.array(z.object({ column: col, id, label: z.string().optional(), match })).min(1),
    values: z.array(z.object({ column: col, id, label: z.string().optional(), unit: z.string().optional() })).min(1),
  }),
  z.object({
    layout: z.literal("matrix"),
    table: id,
    label: z.string().optional(),
    /** Zero-based row and column of the top-left corner (the cell above the row keys). */
    top: z.number().int().min(0).default(0),
    left: z.number().int().min(0).default(0),
    /** The key read along the first row (e.g. width) and the one down the first column. */
    columnKey: z.object({ id, label: z.string().optional(), match }),
    rowKey: z.object({ id, label: z.string().optional(), match }),
    value: z.object({ id, label: z.string().optional(), unit: z.string().optional() }),
  }),
]);
export type TableMapping = z.infer<typeof TableMappingSchema>;
export type TableMappingInput = z.input<typeof TableMappingSchema>;

export interface ImportFinding {
  code: "bad_key" | "bad_value" | "duplicate_row" | "empty" | "invalid_mapping";
  message: string;
  /** Zero-based sheet coordinates of the cell, when there is one. */
  row?: number;
  column?: number;
}

export type TableImport =
  { ok: true; table: DataTable; findings: ImportFinding[]; skipped: number } | { ok: false; findings: ImportFinding[] };

const blank = (c: Cell) => c === null || c === undefined || (typeof c === "string" && c.trim() === "");

/**
 * A number as people type it in a sheet: 1200, "1200", "12,5", "1.200,50", "1,200.50",
 * "1.200.000". With both separators the last one is the decimal one. A lone separator before
 * exactly three digits ("1.200", "1,200") reads differently in Italy and in the US: it is
 * refused, not guessed (the person fixes the cell or formats it as a number).
 */
export function readNumber(c: Cell): number | undefined {
  if (typeof c === "number") return Number.isFinite(c) ? c : undefined;
  if (typeof c !== "string") return undefined;
  let s = c.trim().replace(/[\s\u00a0']/g, "");
  if (!/^[-+]?\d[\d.,]*$/.test(s)) return undefined;
  const dots = s.split(".").length - 1;
  const commas = s.split(",").length - 1;
  if (dots > 0 && commas > 0) {
    const dec = s.lastIndexOf(".") > s.lastIndexOf(",") ? "." : ",";
    const thou = dec === "." ? "," : ".";
    if (s.split(dec).length !== 2) return undefined;
    s = s.split(thou).join("").replace(dec, ".");
  } else if (dots + commas > 1) {
    const sep = dots ? "." : ",";
    if (!new RegExp(`^[-+]?\\d{1,3}(\\${sep}\\d{3})+$`).test(s)) return undefined;
    s = s.split(sep).join("");
  } else if (dots + commas === 1) {
    if (/^[-+]?\d{1,3}[.,]\d{3}$/.test(s)) return undefined;
    s = s.replace(",", ".");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

/** An exact key keeps text as an option id (snake_case, as typed) and numbers as numbers. */
function readKey(c: Cell, m: "exact" | "upTo"): string | number | undefined {
  const n = readNumber(c);
  if (n !== undefined) return n;
  if (m === "upTo" || typeof c !== "string") return undefined;
  const s = c.trim();
  return /^[a-z][a-z0-9_]*$/.test(s) ? s : undefined;
}

export function importTable(grid: readonly (readonly Cell[])[], input: unknown): TableImport {
  const parsed = TableMappingSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, findings: [{ code: "invalid_mapping", message: z.prettifyError(parsed.error) }] };
  const m = parsed.data;
  const findings: ImportFinding[] = [];
  const rows: DataTable["rows"] = [];
  const seen = new Set<string>();
  let skipped = 0;
  const push = (keys: (string | number)[], values: number[], row: number) => {
    const sig = JSON.stringify(keys);
    if (seen.has(sig)) {
      findings.push({ code: "duplicate_row", message: `a row for ${keys.join(", ")} is already there`, row });
      skipped++;
      return;
    }
    seen.add(sig);
    rows.push({ keys, values });
  };
  const at = (r: number, c: number): Cell => grid[r]?.[c];

  let table: DataTable;
  if (m.layout === "rows") {
    for (let r = m.headerRow + 1; r < grid.length; r++) {
      const cells = [...m.keys.map((k) => k.column), ...m.values.map((v) => v.column)];
      if (cells.every((c) => blank(at(r, c)))) continue; // empty line between blocks
      const keys: (string | number)[] = [];
      const values: number[] = [];
      let bad = false;
      for (const k of m.keys) {
        const v = readKey(at(r, k.column), k.match);
        if (v === undefined) {
          findings.push({
            code: "bad_key",
            message: `"${String(at(r, k.column) ?? "")}" is not a ${k.id}`,
            row: r,
            column: k.column,
          });
          bad = true;
        } else keys.push(v);
      }
      for (const v of m.values) {
        const n = readNumber(at(r, v.column));
        if (n === undefined) {
          findings.push({
            code: "bad_value",
            message: `"${String(at(r, v.column) ?? "")}" is not a number`,
            row: r,
            column: v.column,
          });
          bad = true;
        } else values.push(n);
      }
      if (bad) skipped++;
      else push(keys, values, r);
    }
    const header = (c: number) => {
      const h = at(m.headerRow, c);
      return blank(h) ? undefined : String(h).trim();
    };
    table = {
      id: m.table,
      label: m.label,
      keys: m.keys.map((k) => ({ id: k.id, label: k.label ?? header(k.column), match: k.match })),
      columns: m.values.map((v) => ({ id: v.id, label: v.label ?? header(v.column), unit: v.unit })),
      rows,
    };
  } else {
    const colKeys: { c: number; v: string | number }[] = [];
    const head = grid[m.top] ?? [];
    for (let c = m.left + 1; c < head.length; c++) {
      if (blank(head[c])) continue;
      const v = readKey(head[c], m.columnKey.match);
      if (v === undefined)
        findings.push({
          code: "bad_key",
          message: `"${String(head[c])}" is not a ${m.columnKey.id}`,
          row: m.top,
          column: c,
        });
      else colKeys.push({ c, v });
    }
    for (let r = m.top + 1; r < grid.length; r++) {
      const rk = at(r, m.left);
      if (blank(rk)) continue;
      const rv = readKey(rk, m.rowKey.match);
      if (rv === undefined) {
        findings.push({ code: "bad_key", message: `"${String(rk)}" is not a ${m.rowKey.id}`, row: r, column: m.left });
        skipped++;
        continue;
      }
      for (const { c, v } of colKeys) {
        const cell = at(r, c);
        if (blank(cell)) continue; // a hole in the grid: that combination does not exist
        const n = readNumber(cell);
        if (n === undefined) {
          findings.push({ code: "bad_value", message: `"${String(cell)}" is not a number`, row: r, column: c });
          skipped++;
        } else push([v, rv], [n], r);
      }
    }
    table = {
      id: m.table,
      label: m.label,
      keys: [m.columnKey, m.rowKey],
      columns: [m.value],
      rows,
    };
  }
  if (rows.length === 0) findings.push({ code: "empty", message: "no row could be read" });
  if (rows.length === 0) return { ok: false, findings };
  // Same shape the model stores (drops undefined labels).
  return { ok: true, table: DataTableSchema.parse(JSON.parse(JSON.stringify(table))), findings, skipped };
}
