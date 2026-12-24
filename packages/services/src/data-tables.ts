/**
 * Organization data tables (ADR 0023, boards D18, D19, D29; F1.1.10). The organization edits a table here; saving it
 * updates, with a `table.update` command, every product draft whose model holds a table of the same name. Publishing
 * freezes the draft's copy in the version, so the engine never reads `data_tables` and a version never moves.
 */
import { type DataTableCell, type DataTableColumn, type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import { type DataTable, DraftDocumentSchema } from "@cpq-platform/engine";
import { asc, desc, eq } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { commitCommand } from "./models.ts";

export type { DataTableCell, DataTableColumn } from "@cpq-platform/db";

const { dataTables, modelDrafts, modelVersions, products } = schema;

const tenant = <T>(db: Db, ctx: ServiceContext, fn: (tx: Tx) => Promise<T>) =>
  withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, fn);

const NAME = /^[a-z][a-z0-9_]*$/;
const MAX_ROWS = 5000;

/** Which part of a table is wrong; `row` and `column` are zero-based. */
export type DataTableProblem =
  | { field: "label" | "name" | "columns" | "keys" | "values" }
  | { field: "column"; column: number }
  | { field: "cell"; row: number; column: number }
  | { field: "duplicate"; row: number };

export class DataTableInputError extends ServiceError {
  constructor(readonly problem: DataTableProblem) {
    super("invalid", `data table ${problem.field} is not valid`);
  }
}

export interface DataTableSummary {
  id: string;
  name: string;
  label: string;
  sourcePack: string | null;
  columns: DataTableColumn[];
  rowCount: number;
  updatedAt: Date;
}

/** A product that holds the table: its open draft (when changed since the last version) and its latest version. */
export interface DataTableUser {
  productId: string;
  name: string;
  key: string;
  draft: number | null;
  version: number | null;
}

/** An expression of a product that reads the table (D29 «Usata da»). */
export interface DataTableReader {
  kind: "attribute" | "formula" | "constraint" | "rule" | "price";
  id: string;
  label: string;
  /** The product's name and code (`pb_300`). */
  product: string;
  productKey: string;
}

export interface DataTableView extends DataTableSummary {
  rows: DataTableCell[][];
  products: DataTableUser[];
  readers: DataTableReader[];
}

export interface DataTableInput {
  label: string;
  columns: DataTableColumn[];
  rows: DataTableCell[][];
}

const isNumber = (t: DataTableColumn["type"]) => t === "integer" || t === "decimal" || t === "amount";

/** The table's cells checked against its columns; throws on the first problem, in reading order. */
export function checkDataTable(input: DataTableInput): DataTableInput {
  const label = input.label.trim();
  if (!label || label.length > 120) throw new DataTableInputError({ field: "label" });
  const { columns, rows } = input;
  if (columns.length === 0 || columns.length > 40) throw new DataTableInputError({ field: "columns" });
  const ids = new Set<string>();
  columns.forEach((c, i) => {
    const bad =
      !NAME.test(c.id) ||
      c.id.length > 64 ||
      ids.has(c.id) ||
      !c.label.trim() ||
      c.label.length > 120 ||
      !["text", "integer", "decimal", "amount", "boolean"].includes(c.type) ||
      (c.key !== undefined && !["exact", "upTo"].includes(c.key)) ||
      (c.key === "upTo" && !isNumber(c.type)) ||
      (c.key !== undefined && c.type === "boolean") ||
      (c.unit !== undefined && (c.unit.length > 20 || !isNumber(c.type)));
    if (bad) throw new DataTableInputError({ field: "column", column: i });
    ids.add(c.id);
  });
  if (!columns.some((c) => c.key)) throw new DataTableInputError({ field: "keys" });
  if (!columns.some((c) => !c.key && c.type !== "text")) throw new DataTableInputError({ field: "values" });
  if (rows.length > MAX_ROWS) throw new DataTableInputError({ field: "cell", row: MAX_ROWS, column: 0 });
  const seen = new Set<string>();
  const clean = rows.map((row, r) => {
    if (!Array.isArray(row) || row.length !== columns.length)
      throw new DataTableInputError({ field: "cell", row: r, column: 0 });
    const cells = columns.map((c, i) => {
      const v = row[i];
      if (c.type === "text") {
        const s = typeof v === "string" ? v.trim() : v === null || v === undefined ? "" : null;
        if (s === null || s.length > 200 || (c.key && !s))
          throw new DataTableInputError({ field: "cell", row: r, column: i });
        return s || null;
      }
      if (c.type === "boolean") {
        if (typeof v !== "boolean") throw new DataTableInputError({ field: "cell", row: r, column: i });
        return v;
      }
      if (
        typeof v !== "number" ||
        !Number.isFinite(v) ||
        (c.type === "integer" && !Number.isInteger(v)) ||
        (c.type === "amount" && Math.abs(v * 100 - Math.round(v * 100)) > 1e-6)
      )
        throw new DataTableInputError({ field: "cell", row: r, column: i });
      return v;
    });
    const key = JSON.stringify(columns.flatMap((c, i) => (c.key ? [cells[i]] : [])));
    if (seen.has(key)) throw new DataTableInputError({ field: "duplicate", row: r });
    seen.add(key);
    return cells;
  });
  return { label, columns, rows: clean };
}

/**
 * The engine's form of a table (ADR 0023): keys in column order, number and yes/no columns as values (yes = 1),
 * text that is not a key left out. Same table, same result.
 */
export function engineTable(t: {
  name: string;
  label: string;
  columns: DataTableColumn[];
  rows: DataTableCell[][];
}): DataTable {
  const keys = t.columns.flatMap((c, i) => (c.key ? [{ c, i }] : []));
  const values = t.columns.flatMap((c, i) => (!c.key && c.type !== "text" ? [{ c, i }] : []));
  return {
    id: t.name,
    label: t.label,
    keys: keys.map(({ c }) => ({ id: c.id, label: c.label, match: c.key ?? "exact" })),
    columns: values.map(({ c }) => ({ id: c.id, label: c.label, ...(c.unit ? { unit: c.unit } : {}) })),
    rows: t.rows.map((row) => ({
      keys: keys.map(({ i }) => row[i] as string | number),
      values: values.map(({ i }) => (typeof row[i] === "boolean" ? (row[i] ? 1 : 0) : (row[i] as number))),
    })),
  };
}

/** The organization's form of an engine table (a pack's, a draft's): text keys when any key cell is text. */
export function fromEngineTable(t: DataTable): { label: string; columns: DataTableColumn[]; rows: DataTableCell[][] } {
  return {
    label: t.label?.slice(0, 120) || t.id,
    columns: [
      ...t.keys.map((k, i) => ({
        id: k.id,
        label: k.label ?? k.id,
        type: t.rows.some((r) => typeof r.keys[i] === "string") ? ("text" as const) : ("decimal" as const),
        key: k.match,
      })),
      ...t.columns.map((c) => ({
        id: c.id,
        label: c.label ?? c.id,
        type: "decimal" as const,
        ...(c.unit ? { unit: c.unit } : {}),
      })),
    ],
    rows: t.rows.map((r) => [...r.keys, ...r.values]),
  };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Whether an expression tree reads `table`. */
function reads(node: unknown, table: string): boolean {
  if (Array.isArray(node)) return node.some((n) => reads(n, table));
  if (node === null || typeof node !== "object") return false;
  const o = node as Record<string, unknown>;
  if (o.k === "lookup" && o.table === table) return true;
  return Object.values(o).some((v) => reads(v, table));
}

/** The ids an expression tree refers to inside the keys of its lookups into `table` (D29: «Attributo colore_struttura»). */
function keyRefs(node: unknown, table: string, out: Set<string>, inKey = false): Set<string> {
  if (Array.isArray(node)) {
    for (const n of node) keyRefs(n, table, out, inKey);
    return out;
  }
  if (node === null || typeof node !== "object") return out;
  const o = node as Record<string, unknown>;
  if (inKey && o.k === "ref" && typeof o.id === "string") out.add(o.id);
  for (const [k, v] of Object.entries(o))
    keyRefs(v, table, out, inKey || (o.k === "lookup" && o.table === table && k === "keys"));
  return out;
}

/** Who holds the table and what reads it, from the drafts and the latest version of each product. */
async function usersOf(tx: Tx, name: string): Promise<{ products: DataTableUser[]; readers: DataTableReader[] }> {
  const drafts = await tx
    .select({
      productId: products.id,
      name: products.name,
      key: products.key,
      number: modelDrafts.number,
      document: modelDrafts.document,
      baseVersionId: modelDrafts.baseVersionId,
    })
    .from(modelDrafts)
    .innerJoin(products, eq(products.id, modelDrafts.productId))
    .orderBy(asc(products.name));
  const versions = await tx
    .select({ productId: modelVersions.productId, number: modelVersions.number, document: modelVersions.document })
    .from(modelVersions)
    .orderBy(desc(modelVersions.number));
  const latest = new Map<string, (typeof versions)[number]>();
  for (const v of versions) if (!latest.has(v.productId)) latest.set(v.productId, v);
  const tableIn = (document: unknown) =>
    DraftDocumentSchema.safeParse(document).data?.model.tables.find((t) => t.id === name);
  const users: DataTableUser[] = [];
  const readers: DataTableReader[] = [];
  for (const d of drafts) {
    const v = latest.get(d.productId);
    const inDraft = tableIn(d.document);
    const inVersion = v === undefined ? undefined : tableIn(v.document);
    if (!inDraft && !inVersion) continue;
    // The draft counts when it brings the table, or other rows, to the next version.
    users.push({
      productId: d.productId,
      name: d.name,
      key: d.key,
      draft: inDraft && !same(inDraft, inVersion) ? d.number : null,
      version: inVersion ? (v?.number ?? null) : null,
    });
    const parsed = DraftDocumentSchema.safeParse(d.document).data;
    if (!parsed) continue;
    const { model } = parsed;
    const reader = (kind: DataTableReader["kind"], id: string, label: string) =>
      readers.push({ kind, id, label, product: d.name, productKey: d.key });
    const parts = [
      ...model.formulas.map((x) => ["formula", x] as const),
      ...model.constraints.map((x) => ["constraint", x] as const),
      ...model.rules.map((x) => ["rule", x] as const),
      ...parsed.priceLists.flatMap((l) => l.rules).map((x) => ["price", x] as const),
    ];
    // The attributes whose value picks the row: those a lookup into the table takes as its keys.
    const keys = keyRefs(
      parts.map(([, x]) => x),
      name,
      new Set(),
    );
    for (const a of model.attributes) if (keys.has(a.id)) reader("attribute", a.id, a.label ?? a.id);
    for (const [kind, x] of parts)
      if (reads(x, name))
        reader(kind, x.id, ("label" in x && typeof x.label === "string" ? x.label : undefined) ?? x.id);
  }
  // The products with a published version first (board D29: «PB-300 v4 · PA-200 bozza #3»), by name within each.
  users.sort((a, b) => Number(b.version !== null) - Number(a.version !== null) || a.name.localeCompare(b.name));
  const rank = new Map(users.map((u, i) => [u.key, i]));
  readers.sort((a, b) => (rank.get(a.productKey) ?? 0) - (rank.get(b.productKey) ?? 0));
  return { products: users, readers };
}

/**
 * The table's engine form into every draft that holds a table of that name and differs, as a `table.update` command
 * by the person saving (ADR 0023): undoable, in the draft's history. Returns how many drafts changed.
 */
async function pushToDrafts(tx: Tx, ctx: ServiceContext, table: DataTable): Promise<number> {
  const drafts = await tx
    .select({ productId: modelDrafts.productId, document: modelDrafts.document })
    .from(modelDrafts)
    .orderBy(asc(modelDrafts.number));
  let changed = 0;
  for (const d of drafts) {
    const current = DraftDocumentSchema.safeParse(d.document).data?.model.tables.find((t) => t.id === table.id);
    if (!current || same(current, table)) continue;
    await commitCommand(tx, ctx, d.productId, { type: "table.update", table });
    changed++;
  }
  return changed;
}

async function addPackTable(tx: Tx, ctx: ServiceContext, pack: string, t: DataTable) {
  await tx.insert(dataTables).values({
    organizationId: ctx.organizationId,
    name: t.id,
    ...fromEngineTable(t),
    sourcePack: pack,
    createdBy: ctx.userId,
    updatedBy: ctx.userId,
  });
}

/** A pack installed or updated (C20): its tables the organization lacks; the ones it has stay as they are. */
export async function installPackTables(tx: Tx, ctx: ServiceContext, pack: string, tables: DataTable[]) {
  const have = new Set((await tx.select({ name: dataTables.name }).from(dataTables)).map((r) => r.name));
  let added = 0;
  for (const t of tables) {
    if (have.has(t.id) || !NAME.test(t.id)) continue;
    have.add(t.id);
    await addPackTable(tx, ctx, pack, t);
    added++;
  }
  return added;
}

/**
 * A product started from a pack (ADR 0023 §5): the pack's tables the organization lacks become its own; a table it
 * already has keeps its rows, and the new draft takes them.
 */
export async function adoptPackTables(
  tx: Tx,
  ctx: ServiceContext,
  productId: string,
  pack: string,
  tables: DataTable[],
) {
  for (const t of tables) {
    if (!NAME.test(t.id)) continue;
    const [own] = await tx.select().from(dataTables).where(eq(dataTables.name, t.id));
    if (!own) {
      await addPackTable(tx, ctx, pack, t);
      continue;
    }
    const mine = engineTable(own);
    if (!same(mine, t)) await commitCommand(tx, ctx, productId, { type: "table.update", table: mine });
  }
}

function summary(r: typeof dataTables.$inferSelect): DataTableSummary {
  return {
    id: r.id,
    name: r.name,
    label: r.label,
    sourcePack: r.sourcePack,
    columns: r.columns,
    rowCount: r.rows.length,
    updatedAt: r.updatedAt,
  };
}

/** A table a quote's extra item can come from (G13 «Da tabella dati»): its rows, each with its key and money. */
export interface ExtraChoice {
  id: string;
  name: string;
  label: string;
  rows: { key: (string | number)[]; words: string; amount: number }[];
}

export const dataTableService = {
  /** G13: the tables with a money column, and their rows in words («Zona B · Lombardia, Piemonte»). */
  async extraChoices(db: Db, ctx: ServiceContext): Promise<ExtraChoice[]> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const rows = await tx.select().from(dataTables).orderBy(asc(dataTables.label));
      return rows.flatMap((t) => {
        const money = t.columns.findIndex((c) => c.type === "amount" && !c.key);
        if (money < 0) return [];
        return [
          {
            id: t.id,
            name: t.name,
            label: t.label,
            rows: t.rows.map((r) => ({
              key: t.columns.flatMap((c, i) => (c.key ? [r[i] as string | number] : [])),
              words: t.columns
                .flatMap((c, i) => ((c.key || c.type === "text") && r[i] !== null ? [String(r[i])] : []))
                .join(" · "),
              amount: Number(r[money]),
            })),
          },
        ];
      });
    });
  },

  /** D18: the organization's tables, by label. */
  async list(db: Db, ctx: ServiceContext): Promise<DataTableSummary[]> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) =>
      (await tx.select().from(dataTables).orderBy(asc(dataTables.label))).map(summary),
    );
  },

  /** D29: a table with its rows, the products that hold it and the expressions that read it. */
  async get(db: Db, ctx: ServiceContext, id: string): Promise<DataTableView> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const [row] = await tx.select().from(dataTables).where(eq(dataTables.id, id));
      if (!row) throw new ServiceError("not_found", "data table not found");
      return { ...summary(row), rows: row.rows, ...(await usersOf(tx, row.name)) };
    });
  },

  /** D18 «Nuova tabella», D19's import: a new table under a name no other table has. */
  async create(db: Db, ctx: ServiceContext, p: DataTableInput & { name: string }): Promise<{ id: string }> {
    assertCan(ctx, "model:edit");
    if (!NAME.test(p.name) || p.name.length > 64) throw new DataTableInputError({ field: "name" });
    const input = checkDataTable(p);
    return tenant(db, ctx, async (tx) => {
      const [taken] = await tx.select({ id: dataTables.id }).from(dataTables).where(eq(dataTables.name, p.name));
      if (taken) throw new ServiceError("conflict", "a data table with this name exists");
      const [row] = await tx
        .insert(dataTables)
        .values({
          organizationId: ctx.organizationId,
          name: p.name,
          ...input,
          createdBy: ctx.userId,
          updatedBy: ctx.userId,
        })
        .returning();
      if (!row) throw new ServiceError("invalid", "data table not created");
      await recordAudit(tx, ctx, {
        action: "data_table.created",
        subject: { type: "data_table", id: row.id, label: row.label },
        details: { name: row.name, rows: row.rows.length },
      });
      return { id: row.id };
    });
  },

  /**
   * D29's save: the label, columns and rows, then the drafts that hold the table. A column a draft's expressions may
   * read keeps its id: once a draft holds the table, ids and keys cannot change.
   */
  async save(db: Db, ctx: ServiceContext, id: string, p: DataTableInput): Promise<{ id: string; drafts: number }> {
    assertCan(ctx, "model:edit");
    const input = checkDataTable(p);
    return tenant(db, ctx, async (tx) => {
      const [row] = await tx.select().from(dataTables).where(eq(dataTables.id, id)).for("update");
      if (!row) throw new ServiceError("not_found", "data table not found");
      const shape = (cs: DataTableColumn[]) =>
        cs.filter((c) => c.key || c.type !== "text").map((c) => [c.id, c.key ?? null]);
      const held = (await usersOf(tx, row.name)).products.length > 0;
      if (held && !same(shape(row.columns), shape(input.columns))) throw new DataTableInputError({ field: "columns" });
      await tx
        .update(dataTables)
        .set({ ...input, updatedBy: ctx.userId, updatedAt: new Date() })
        .where(eq(dataTables.id, id));
      const drafts = await pushToDrafts(tx, ctx, engineTable({ name: row.name, ...input }));
      await recordAudit(tx, ctx, {
        action: "data_table.saved",
        subject: { type: "data_table", id, label: input.label },
        details: { name: row.name, rows: input.rows.length, drafts },
      });
      return { id, drafts };
    });
  },
};
