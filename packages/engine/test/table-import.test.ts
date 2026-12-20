import { describe, expect, it } from "vitest";
import { E } from "../src/ast.ts";
import { compile, evaluate } from "../src/engine.ts";
import { importTable, readNumber } from "../src/table-import.ts";

describe("readNumber", () => {
  it("reads numbers as people type them, refuses what is ambiguous", () => {
    expect(readNumber(1200)).toBe(1200);
    expect(readNumber(" 1200 ")).toBe(1200);
    expect(readNumber("12,5")).toBe(12.5);
    expect(readNumber("12.5")).toBe(12.5);
    expect(readNumber("1.200,50")).toBe(1200.5);
    expect(readNumber("1,200.50")).toBe(1200.5);
    expect(readNumber("1.200.000")).toBe(1200000);
    expect(readNumber("1 200")).toBe(1200);
    expect(readNumber("-3")).toBe(-3);
    expect(readNumber("1.200")).toBeUndefined();
    expect(readNumber("1,200")).toBeUndefined();
    expect(readNumber("€ 12")).toBeUndefined();
    expect(readNumber("abc")).toBeUndefined();
    expect(readNumber(null)).toBeUndefined();
    expect(readNumber(Number.NaN)).toBeUndefined();
  });
});

describe("importTable", () => {
  it("rows layout: chosen columns become keys and values, headers become labels", () => {
    const grid = [
      ["Finitura", "Note", "Fattore", "Peso kg/m2"],
      ["matte", "x", 1, "2,5"],
      [null, null, null, null],
      ["gloss", "", "1,2", 3],
    ];
    const r = importTable(grid, {
      layout: "rows",
      table: "finish_data",
      keys: [{ column: 0, id: "finish", match: "exact" }],
      values: [
        { column: 2, id: "factor" },
        { column: 3, id: "weight", unit: "kg/m2" },
      ],
    });
    expect(r).toEqual({
      ok: true,
      skipped: 0,
      findings: [],
      table: {
        id: "finish_data",
        keys: [{ id: "finish", label: "Finitura", match: "exact" }],
        columns: [
          { id: "factor", label: "Fattore" },
          { id: "weight", label: "Peso kg/m2", unit: "kg/m2" },
        ],
        rows: [
          { keys: ["matte"], values: [1, 2.5] },
          { keys: ["gloss"], values: [1.2, 3] },
        ],
      },
    });
  });

  it("rows layout: unreadable cells are findings with coordinates, the row is left out", () => {
    const r = importTable(
      [
        ["k", "v"],
        [1000, "n/d"],
        ["Mille", 5],
        [2000, 7],
        [2000, 8],
      ],
      { layout: "rows", table: "t", keys: [{ column: 0, id: "k", match: "upTo" }], values: [{ column: 1, id: "v" }] },
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.table.rows).toEqual([{ keys: [2000], values: [7] }]);
    expect(r.skipped).toBe(3);
    expect(r.findings.map((f) => [f.code, f.row, f.column])).toEqual([
      ["bad_value", 1, 1],
      ["bad_key", 2, 0],
      ["duplicate_row", 4, undefined],
    ]);
  });

  it("matrix layout: a price grid width × height, holes are combinations that do not exist", () => {
    const grid = [
      ["L \\ H", 1000, 2000, 3000],
      [1000, 100, 180, 240],
      [2500, 150, 260, ""],
    ];
    const r = importTable(grid, {
      layout: "matrix",
      table: "price_grid",
      columnKey: { id: "width", match: "upTo" },
      rowKey: { id: "height", match: "upTo" },
      value: { id: "price" },
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.table.rows).toHaveLength(5);
    // The imported table plugs into a model as is.
    const cm = compile({
      schemaVersion: 1,
      id: "panel",
      version: 1,
      label: "Panel",
      attributes: [
        { id: "width", type: "integer", min: 500, max: 3000 },
        { id: "height", type: "integer", min: 500, max: 2500 },
      ],
      tables: [r.table],
      formulas: [{ id: "grid_price", expr: E.lookup("price_grid", "price", "width", "height") }],
      constraints: [
        { id: "exists", severity: "hard", expr: E.cmp(">", "grid_price", 0), message: "size not available" },
      ],
    });
    expect(cm.diagnostics).toEqual([]);
    expect(evaluate(cm, { width: 1500, height: 1200 }).formulas.grid_price).toBe(260);
    expect(evaluate(cm, { width: 2500, height: 2000 }).status).toBe("invalid");
  });

  it("a bad mapping or a sheet with nothing readable is refused", () => {
    expect(importTable([], { layout: "rows", table: "Bad Id", keys: [], values: [] }).ok).toBe(false);
    const r = importTable([["k", "v"]], {
      layout: "rows",
      table: "t",
      keys: [{ column: 0, id: "k", match: "exact" }],
      values: [{ column: 1, id: "v" }],
    });
    expect(r).toEqual({ ok: false, findings: [{ code: "empty", message: "no row could be read" }] });
  });
});
