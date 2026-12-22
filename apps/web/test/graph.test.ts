import { readFileSync } from "node:fs";
import { DraftDocumentSchema, E, type Expr, emptyDraft } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { exprText } from "@/lib/model/expr-text";
import { edgesAround, elementOf, LOOSE, modelAround, modelGraph, NODE, nodeKeyOf } from "@/lib/model/graph";

const sector = (path: string) =>
  DraftDocumentSchema.parse({
    model: JSON.parse(
      readFileSync(new URL(`../../../packages/engine/sectors/json/${path}.model.json`, import.meta.url), "utf8"),
    ),
  }).model;

describe("the model as a map", () => {
  const pb300 = sector("tende-pergole/pb_300");

  it("links a Rule to what it reads and to what it changes", () => {
    const g = modelGraph(pb300);
    expect(g.edges.map((e) => e.id)).toContain("reads:attribute:larghezza>rule:r_07");
    expect(g.edges.map((e) => e.id)).toContain("changes:rule:r_07>attribute:montante_centrale");
    expect(nodeKeyOf(g, { kind: "attribute", id: "larghezza" })).toBe("module:dimensioni");
    expect(edgesAround(g, { kind: "module", id: "dimensioni" }).map((e) => e.target.id)).toContain("r_07");
  });

  it.each(["tende-pergole/pb_300", "tende-pergole/tenda_pergola", "serramenti/finestra"])(
    "%s: every element once, no overlap, always in the same places",
    (path) => {
      const model = sector(path);
      const g = modelGraph(model);
      expect(modelGraph(structuredClone(model))).toEqual(g);
      expect(g.nodes.filter((n) => n.kind !== "module")).toHaveLength(
        model.rules.length + model.constraints.length + model.formulas.length,
      );
      expect(g.nodes.flatMap((n) => n.attributes)).toHaveLength(model.attributes.length);
      for (const a of g.nodes)
        for (const b of g.nodes)
          if (a !== b && a.x === b.x && a.y <= b.y) expect(a.y + a.height + NODE.gapY).toBeLessThanOrEqual(b.y);
    },
  );

  it("reads one element at a time: a Rule with only what it reads and changes", () => {
    const around = modelAround(pb300, { kind: "rule", id: "r_07" });
    expect(around.attributes.map((a) => a.id)).toEqual(["larghezza", "montante_centrale"]);
    expect(around.modules.map((m) => m.id)).toEqual(["dimensioni", "struttura"]);
    expect([around.rules.length, around.constraints.length]).toEqual([1, 0]);
  });

  it("writes a condition with the model's own names", () => {
    const words = {
      name: (id: string) => (id === "tipo" ? "Tipologia" : id),
      value: (_: string, v: string | boolean) => (v === "fisso" ? "Fisso" : v === true ? "Sì" : String(v)),
      and: "e",
      or: "o",
      not: "non",
    };
    const text = (e: Expr) => exprText(e, "it", words);
    expect(text(E.and(E.cmp(">", "larghezza", 4500), E.not(E.eq("tipo", "fisso"))))).toBe(
      "larghezza > 4500 e Tipologia ≠ Fisso",
    );
    expect(text(E.or(E.in("tipo", "fisso", "due"), E.eq("led", true)))).toBe("Tipologia = Fisso o due o led = Sì");
    expect(text(E.not(E.in("tipo", "fisso", "due")))).toBe("Tipologia ≠ Fisso, due");
    // Without words it stays the notation of the version diff (D26).
    expect(exprText(E.not(E.eq("tipo", "fisso")), "it")).toBe("¬tipo = fisso");
  });

  it("keeps attributes with no module, and references to nothing add no edge", () => {
    const { model } = emptyDraft("p", "P");
    model.attributes.push({ id: "a", type: "boolean" });
    model.constraints.push({ id: "c", severity: "hard", message: "", expr: E.eq("gone", true) });
    const g = modelGraph(model);
    expect(g.nodes[0]).toMatchObject({ kind: "module", id: LOOSE });
    expect(g.edges).toEqual([]);
    expect(modelGraph(emptyDraft("p", "P").model)).toEqual({ nodes: [], edges: [] });
  });

  it("finds the element a diagnostic is about, however the engine names it", () => {
    const at = (where: string, code = "type_error") => elementOf(pb300, { level: "error", code, message: "", where });
    expect(at("r_07")).toEqual({ kind: "rule", id: "r_07" });
    expect(at("rule r_07")).toEqual({ kind: "rule", id: "r_07" });
    expect(at("attributes.0.min", "schema")).toEqual({ kind: "attribute", id: "larghezza" });
    expect(at("lamelle", "dead_option")).toEqual({ kind: "attribute", id: "lamelle" });
    expect(at("altro")).toBeNull();
  });
});
