// Organization data tables (ADR 0023, D18, D29): the organization edits them, the drafts that hold them follow,
// a published version keeps the rows it was published with.
import { E } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { checkDataTable, type DataTableInput, dataTableService as dt, engineTable } from "../src/data-tables.ts";
import { modelService as m } from "../src/models.ts";
import { code, line, modeler, sales, setup } from "./harness.ts";

const colori = (surcharge = 8): DataTableInput => ({
  label: "Colori RAL",
  columns: [
    { id: "codice", label: "Codice", type: "text", key: "exact" },
    { id: "nome", label: "Nome", type: "text" },
    { id: "supplemento_pct", label: "Supplemento", type: "decimal", unit: "%" },
    { id: "attivo", label: "Attivo", type: "boolean" },
  ],
  rows: [
    ["7016", "Grigio antracite", surcharge, true],
    ["9010", "Bianco puro", 0, false],
  ],
});

describe("data tables", () => {
  it("gives the engine keys and values, never the text that only describes a row", () => {
    expect(engineTable({ name: "colori_ral", ...colori() })).toEqual({
      id: "colori_ral",
      label: "Colori RAL",
      keys: [{ id: "codice", label: "Codice", match: "exact" }],
      columns: [
        { id: "supplemento_pct", label: "Supplemento", unit: "%" },
        { id: "attivo", label: "Attivo" },
      ],
      rows: [
        { keys: ["7016"], values: [8, 1] },
        { keys: ["9010"], values: [0, 0] },
      ],
    });
    const bad = (input: DataTableInput) => {
      try {
        checkDataTable(input);
        return null;
      } catch (e) {
        return (e as { problem: unknown }).problem;
      }
    };
    expect(bad({ ...colori(), rows: [["7016", null, null, true]] })).toEqual({ field: "cell", row: 0, column: 2 });
    expect(
      bad({
        ...colori(),
        rows: [
          ["7016", "", 1, true],
          ["7016", "", 2, true],
        ],
      }),
    ).toEqual({ field: "duplicate", row: 1 });
    expect(bad({ ...colori(), columns: colori().columns.map((c) => ({ ...c, key: undefined })) })).toEqual({
      field: "keys",
    });
  });

  it("updates the drafts that hold the table, as a change of the draft", async () => {
    const db = await setup();
    const { id } = await dt.create(db, modeler, { name: "colori_ral", ...colori() });
    expect(await code(dt.create(db, modeler, { name: "colori_ral", ...colori() }))).toBe("conflict");
    expect(await code(dt.create(db, sales, { name: "altri", ...colori() }))).toBe("forbidden");

    const product = await m.createProduct(db, modeler, {
      configuratorId: await line(db),
      key: "pergola",
      name: "Pergola",
    });
    for (const command of [
      { type: "attribute.add", attribute: { id: "ral", type: "enum", options: [{ id: "r7016" }, { id: "r9010" }] } },
      { type: "table.add", table: engineTable({ name: "colori_ral", ...colori() }) },
      {
        type: "formula.add",
        formula: {
          id: "maggiorazione",
          label: "Maggiorazione RAL",
          expr: E.lookup("colori_ral", "supplemento_pct", E.ref("ral")),
        },
      },
    ])
      await m.applyCommand(db, modeler, product.id, command);
    const before = await dt.get(db, modeler, id);
    expect(before.products).toMatchObject([{ name: "Pergola", key: "pergola", version: null }]);
    expect(before.readers).toEqual([
      { kind: "attribute", id: "ral", label: "ral", product: "Pergola", productKey: "pergola" },
      { kind: "formula", id: "maggiorazione", label: "Maggiorazione RAL", product: "Pergola", productKey: "pergola" },
    ]);

    expect(await dt.save(db, modeler, id, colori(12))).toEqual({ id, drafts: 1 });
    const draft = await m.getDraft(db, modeler, product.id);
    expect(draft.document.model.tables[0]?.rows[0]).toEqual({ keys: ["7016"], values: [12, 1] });
    // The same rows again change nothing.
    expect(await dt.save(db, modeler, id, colori(12))).toEqual({ id, drafts: 0 });
    // A draft reads the column by its id: it cannot change while a product holds the table.
    const renamed = {
      ...colori(),
      columns: colori().columns.map((c) => (c.id === "attivo" ? { ...c, id: "in_uso" } : c)),
    };
    expect(await code(dt.save(db, modeler, id, renamed))).toBe("invalid");
    expect((await dt.list(db, modeler))[0]).toMatchObject({ name: "colori_ral", rowCount: 2 });
  });
});
