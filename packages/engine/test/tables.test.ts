/**
 * Data tables (roadmap F1.1.9): lookups from Rule, Constraint, formula and price expressions.
 * The model is deliberately generic: the engine knows tables, not industries.
 */
import { describe, expect, it } from "vitest";
import { E } from "../src/ast.ts";
import { applyCommand, checkDraft, commandsFor, emptyDraft, replay } from "../src/commands.ts";
import { availableValues, compile, evaluate, resolve, validateModel } from "../src/engine.ts";
import type { ProductModelInput, Selections } from "../src/schema.ts";
import { allowed, attr, roundTrip } from "./helpers.ts";

const grid = {
  id: "price_grid",
  keys: [
    { id: "width", match: "upTo" as const },
    { id: "height", match: "upTo" as const },
  ],
  columns: [{ id: "price", unit: "EUR" }],
  rows: [
    { keys: [1000, 1000], values: [100] },
    { keys: [1000, 2500], values: [150] },
    { keys: [2000, 1000], values: [180] },
    { keys: [2000, 2500], values: [260] },
    { keys: [3000, 1000], values: [240] },
    { keys: [3000, 2500], values: [350] },
  ],
};

const model: ProductModelInput = {
  schemaVersion: 1,
  id: "panel",
  version: 1,
  label: "Panel",
  attributes: [
    { id: "width", type: "integer", min: 500, max: 3000 },
    { id: "height", type: "integer", min: 500, max: 2500 },
    {
      id: "finish",
      type: "enum",
      options: [{ id: "matte" }, { id: "gloss" }, { id: "raw" }],
    },
    { id: "drive", type: "enum", options: [{ id: "small" }, { id: "large" }] },
  ],
  tables: [
    grid,
    {
      id: "drive_capacity",
      keys: [{ id: "drive", match: "exact" }],
      columns: [{ id: "max_area", unit: "m2" }],
      rows: [
        { keys: ["small"], values: [3] },
        { keys: ["large"], values: [8] },
      ],
    },
    {
      // "raw" has no row: the table says that finish does not exist.
      id: "finish_factor",
      keys: [{ id: "finish", match: "exact" }],
      columns: [{ id: "factor" }],
      rows: [
        { keys: ["matte"], values: [1] },
        { keys: ["gloss"], values: [1.2] },
      ],
    },
  ],
  formulas: [
    { id: "area", expr: E.div(E.mul("width", "height"), 1_000_000) },
    { id: "grid_price", expr: E.lookup("price_grid", "price", "width", "height") },
  ],
  constraints: [
    {
      id: "drive_carries_area",
      severity: "hard",
      expr: E.cmp("<=", "area", E.lookup("drive_capacity", "max_area", "drive")),
      message: "the drive cannot carry this area",
    },
    {
      id: "finish_exists",
      severity: "hard",
      expr: E.cmp(">", E.lookup("finish_factor", "factor", "finish"), 0),
      message: "finish not available",
    },
  ],
};

const cm = () => compile(roundTrip(model));

describe("lookup values", () => {
  it("upTo picks the smallest breakpoint at or above the value, boundaries inclusive", () => {
    const ev = (width: number, height: number) =>
      evaluate(cm(), { width, height, finish: "matte", drive: "large" }).formulas.grid_price;
    expect(ev(1200, 900)).toBe(180);
    expect(ev(1000, 1000)).toBe(100);
    expect(ev(1001, 1001)).toBe(260);
    expect(ev(500, 500)).toBe(100);
    expect(ev(3000, 2500)).toBe(350);
  });

  it("an open configuration shows the range of the rows it can still reach", () => {
    expect(evaluate(cm(), { width: 1500 }).formulas.grid_price).toEqual({ min: 180, max: 260 });
  });

  it("is deterministic whatever the order of the rows", () => {
    const shuffled = roundTrip(model);
    shuffled.tables![0]!.rows.reverse();
    const sel = { width: 2100, height: 2000, finish: "gloss", drive: "large" };
    expect(evaluate(compile(shuffled), sel)).toEqual(evaluate(cm(), sel));
  });
});

describe("lookups in constraints", () => {
  it("a key without a row is never selectable", () => {
    expect(allowed(availableValues(cm(), {}), "finish")).toEqual(["matte", "gloss"]);
    const v = validateModel(cm());
    expect(v.diagnostics.find((d) => d.code === "dead_option")?.where).toBe("finish");
  });

  it("narrows an enum key from the value the table must give", () => {
    // 3000 × 2500 = 7.5 m²: only the large drive carries it.
    const dm = availableValues(cm(), { width: 3000, height: 2500 });
    expect(allowed(dm, "drive")).toEqual(["large"]);
  });

  it("the small drive bounds the other dimension through the table", () => {
    const dm = availableValues(cm(), { drive: "small", width: 2000 });
    expect(attr(dm, "height").range?.max).toBe(1500);
  });

  it("narrows numeric keys from the value the table must give", () => {
    const capped = roundTrip(model);
    capped.constraints!.push({
      id: "budget",
      severity: "hard",
      expr: E.cmp("<=", "grid_price", 180),
      message: "over budget",
    });
    const c = compile(capped);
    // price <= 180 leaves rows (1000,1000) (1000,2500) (2000,1000): width <= 2000.
    expect(attr(availableValues(c, {}), "width").range).toMatchObject({ min: 500, max: 2000 });
    // with a height above 1000 only the 1000-wide column is left.
    expect(attr(availableValues(c, { height: 1200 }), "width").range).toMatchObject({ min: 500, max: 1000 });
    // a width past the first breakpoint keeps height on the first row: up to 1000.
    expect(attr(availableValues(c, { width: 1001 }), "height").range).toMatchObject({ min: 500, max: 1000 });
    expect(evaluate(c, { width: 2500, height: 600, finish: "matte", drive: "large" }).status).toBe("invalid");
  });

  it("never prunes a value that has a valid completion (brute force on a small grid)", () => {
    const small = roundTrip(model);
    small.attributes = [
      { id: "width", type: "integer", min: 1, max: 6 },
      { id: "height", type: "integer", min: 1, max: 5 },
      { id: "drive", type: "enum", options: [{ id: "small" }, { id: "large" }] },
    ];
    small.tables = [
      {
        id: "g",
        keys: [
          { id: "w", match: "upTo" },
          { id: "h", match: "upTo" },
        ],
        columns: [{ id: "v" }],
        rows: [
          { keys: [2, 2], values: [1] },
          { keys: [2, 5], values: [4] },
          { keys: [4, 2], values: [2] },
          { keys: [4, 5], values: [6] },
          { keys: [6, 2], values: [3] },
        ],
      },
      {
        id: "cap",
        keys: [{ id: "d", match: "exact" }],
        columns: [{ id: "max" }],
        rows: [
          { keys: ["small"], values: [2] },
          { keys: ["large"], values: [5] },
        ],
      },
    ];
    small.formulas = [];
    small.constraints = [
      {
        id: "fits",
        severity: "hard",
        expr: E.cmp("<=", E.lookup("g", "v", "width", "height"), E.lookup("cap", "max", "drive")),
        message: "no",
      },
    ];
    const c = compile(small);
    const all: Selections[] = [];
    for (let w = 1; w <= 6; w++)
      for (let h = 1; h <= 5; h++) for (const d of ["small", "large"]) all.push({ width: w, height: h, drive: d });
    const valid = all.filter((s) => evaluate(c, s).status === "valid");
    // (6, 3..5) has no row: never valid.
    expect(valid.some((s) => s.width === 6 && (s.height as number) > 2)).toBe(false);
    const partials: Selections[] = [{}, { drive: "small" }, { width: 5 }, { height: 4 }, { drive: "small", width: 3 }];
    for (const p of partials) {
      const res = resolve(c, p, { skipDefaults: true });
      const completions = valid.filter((s) => Object.entries(p).every(([k, v]) => s[k] === v));
      expect(res.propagation.ok).toBe(completions.length > 0);
      for (const s of completions) {
        const w = res.env[c.attrIndex.get("width")!]!;
        const h = res.env[c.attrIndex.get("height")!]!;
        if (w.t !== "n" || h.t !== "n") throw new Error("numeric");
        expect(s.width).toBeGreaterThanOrEqual(w.lo);
        expect(s.width).toBeLessThanOrEqual(w.hi);
        expect(s.height).toBeGreaterThanOrEqual(h.lo);
        expect(s.height).toBeLessThanOrEqual(h.hi);
      }
    }
  });
});

describe("table checks", () => {
  const codes = (patch: (m: ProductModelInput) => void) => {
    const m = roundTrip(model);
    patch(m);
    return compile(m).diagnostics.map((d) => [d.code, d.where, d.message]);
  };

  it("a clean model has no diagnostics", () => {
    expect(codes(() => {})).toEqual([]);
  });

  it("references: unknown table, unknown column, wrong number of keys, value not an option", () => {
    const f = (expr: ReturnType<typeof E.lookup>) =>
      codes((m) => {
        m.formulas!.push({ id: "probe", expr });
      });
    expect(f(E.lookup("nope", "price", "width", "height"))[0]?.[2]).toBe('unknown table "nope"');
    expect(f(E.lookup("price_grid", "cost", "width", "height"))[0]?.[2]).toBe(
      '"cost" is not a column of table price_grid',
    );
    expect(f(E.lookup("price_grid", "price", "width"))[0]?.[2]).toBe("table price_grid takes 2 key(s), got 1");
    expect(f(E.lookup("drive_capacity", "max_area", "finish"))[0]?.[2]).toBe('"small" is not an option of finish');
    expect(f(E.lookup("drive_capacity", "max_area", "width"))[0]?.[2]).toBe(
      "key 1 of table drive_capacity needs an enum attribute, width is num",
    );
  });

  it("shape: duplicate rows, bad arity, mixed keys, upTo on text, empty table", () => {
    const shape = (rows: { keys: (string | number)[]; values: number[] }[], match: "exact" | "upTo" = "exact") =>
      codes((m) => {
        m.tables!.push({ id: "t", keys: [{ id: "k", match }], columns: [{ id: "v" }], rows });
      }).map(([code]) => code);
    expect(
      shape([
        { keys: [1], values: [1] },
        { keys: [1], values: [2] },
      ]),
    ).toEqual(["duplicate_row"]);
    expect(shape([{ keys: [1, 2], values: [1] }])).toEqual(["bad_row"]);
    expect(
      shape([
        { keys: [1], values: [1] },
        { keys: ["a"], values: [1] },
      ]),
    ).toEqual(["bad_row"]);
    expect(shape([{ keys: ["a"], values: [1] }], "upTo")).toEqual(["bad_row"]);
    expect(shape([])).toEqual(["empty_table"]);
  });
});

describe("table commands", () => {
  it("add, update and remove go through the single door, and a whole model replays", () => {
    let doc = emptyDraft("panel", "Panel");
    const add = applyCommand(doc, { type: "table.add", table: grid });
    expect(add.ok).toBe(true);
    if (!add.ok) return;
    doc = add.document;
    expect(applyCommand(doc, { type: "table.add", table: grid })).toMatchObject({ ok: false, code: "duplicate_id" });
    const upd = applyCommand(doc, { type: "table.update", table: { ...grid, label: "Grid" } });
    expect(upd.ok && upd.document.model.tables[0]?.label).toBe("Grid");
    expect(applyCommand(doc, { type: "table.remove", id: "price_grid" })).toMatchObject({ ok: true });
    expect(applyCommand(doc, { type: "table.remove", id: "nope" })).toMatchObject({ ok: false, code: "not_found" });

    const full = { model: compile(roundTrip(model)).model, priceLists: [] };
    const r = replay(emptyDraft("panel", "x"), commandsFor(full));
    expect(r.ok && r.document).toEqual(full);
    if (r.ok) expect(checkDraft(r.document).publishable).toBe(true);
  });
});
