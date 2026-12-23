import { describe, expect, it } from "vitest";
import { applyPlan, guessType, planColumns, readCell } from "@/lib/table-import";

const header = ["Codice", "Descrizione", "Sezione (mm)", "Peso kg/m", "Costo €/m"];
const body = [
  ["PRF-120", "Montante 120×120", 120, 4.82, 18.4],
  ["PRF-150", "Montante 150×150", 150, "6,10", 23.9],
  ["PRF-TR", "Trave perimetrale", 200, 7.35, "n.d."],
  [null, null, null, null, null],
];

describe("table import (D19)", () => {
  it("reads cells by type, and says when it cannot", () => {
    expect(readCell("6,10", "decimal")).toBe(6.1);
    expect(readCell("n.d.", "decimal")).toBeUndefined();
    expect(readCell(4.5, "integer")).toBeUndefined();
    expect(readCell("sì", "boolean")).toBe(true);
    expect(readCell("  ", "text")).toBeNull();
    expect(guessType([1, 2, 3])).toBe("integer");
    expect(guessType(["a", 2])).toBe("text");
  });

  it("names and types the columns, and leaves out the rows that do not fit", () => {
    const plan = planColumns(header, body);
    expect(plan.map((p) => (p.skip ? null : [p.id, p.type, p.key ?? null]))).toEqual([
      ["codice", "text", "exact"],
      ["descrizione", "text", null],
      ["sezione_mm", "integer", null],
      ["peso_kg_m", "decimal", null],
      ["costo_m", "text", null],
    ]);
    const costo = { ...plan[4], skip: false as const, id: "costo_eur_m", label: "Costo €/m", type: "decimal" as const };
    const r = applyPlan([...plan.slice(0, 4), costo], body);
    expect(r.rows).toEqual([
      ["PRF-120", "Montante 120×120", 120, 4.82, 18.4],
      ["PRF-150", "Montante 150×150", 150, 6.1, 23.9],
    ]);
    expect(r.skipped).toEqual([{ row: 4, columns: ["Costo €/m"] }]);
    expect(applyPlan([{ skip: true }, ...plan.slice(1)], body).columns.map((c) => c.id)).toEqual([
      "descrizione",
      "sezione_mm",
      "peso_kg_m",
      "costo_m",
    ]);
  });
});
