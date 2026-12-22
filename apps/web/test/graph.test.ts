import { readFileSync } from "node:fs";
import { DraftDocumentSchema, E, type Expr, emptyDraft } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { acrossGraph } from "@/lib/model/across";
import { dependencyGraph } from "@/lib/model/dependency-graph";
import { exprText } from "@/lib/model/expr-text";
import {
  edgesAround,
  edgesOf,
  elementOf,
  keyOf,
  LOOSE,
  modelAround,
  modelGraph,
  NODE,
  nodeKeyOf,
  nodeKeysOf,
  placeOf,
} from "@/lib/model/graph";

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

  it("a large model: every link in the gutter between its two columns, one lane for all those of an attribute", () => {
    for (const g of [modelGraph(sector("serramenti/finestra")), dependencyGraph(sector("serramenti/finestra"))]) {
      expect(g.routes?.size).toBe(g.edges.length);
      const columns = [...new Set(g.nodes.map((n) => n.x))];
      expect(columns).toHaveLength(3);
      for (const e of g.edges) {
        const route = g.routes?.get(e.id);
        if (!route) throw new Error(`no route for ${e.id}`);
        // Never over a node.
        for (const n of g.nodes) {
          const width = "width" in n ? n.width : NODE.width;
          expect(route.lane < n.x || route.lane > n.x + width).toBe(true);
        }
        const trunk = `${e.kind} ${keyOf(e.kind === "changes" ? e.target : e.source)}`;
        const same = g.edges.filter(
          (o) =>
            `${o.kind} ${keyOf(o.kind === "changes" ? o.target : o.source)}` === trunk &&
            (o.target.kind === "rule") === (e.target.kind === "rule"),
        );
        expect(new Set(same.map((o) => g.routes?.get(o.id)?.lane)).size).toBe(1);
      }
    }
    // A small one keeps the boards' columns and curves.
    expect(modelGraph(pb300).routes).toBeUndefined();
  });

  it("reads one element at a time: a Rule with only what it reads and changes", () => {
    const around = modelAround(pb300, { kind: "rule", id: "r_07" });
    expect(around.attributes.map((a) => a.id)).toEqual(["larghezza", "montante_centrale"]);
    expect(around.modules.map((m) => m.id)).toEqual(["dimensioni", "struttura"]);
    expect([around.rules.length, around.constraints.length]).toEqual([1, 0]);
  });

  it("reads a part from left to right: what a Rule reads, the Rule, what it changes", () => {
    const finestra = sector("serramenti/finestra");
    const part = modelAround(finestra, { kind: "rule", id: "r_alluminio_colori" });
    const g = acrossGraph(part, edgesOf(part));
    const x = (key: string) => g.nodes.find((n) => n.key === key)?.x ?? Number.NaN;
    for (const e of g.edges) {
      const { from, to, direction } = placeOf(g, e);
      expect(direction).toBe("forward");
      expect(x(from.node)).toBeLessThan(x(to.node));
    }
    expect(g.titles?.map((c) => c.title)).toEqual(["attributes", "rules", "attributes"]);
  });

  it("puts a Constraint between its «when» and what it limits, and an attribute read and changed on both sides", () => {
    const finestra = sector("serramenti/finestra");
    const part = modelAround(finestra, { kind: "constraint", id: "c_altezza_profilo" });
    const g = acrossGraph(part, edgesOf(part));
    const at = new Map(g.edges.map((e) => [e.source.id, placeOf(g, e)]));
    expect(at.get("profilo")).toMatchObject({ direction: "forward", arrow: "start" });
    expect(at.get("altezza")).toMatchObject({ direction: "back", arrow: "start" });

    const { model } = emptyDraft("p", "P");
    model.attributes.push({ id: "a", type: "boolean" }, { id: "b", type: "boolean" });
    const rule = (id: string, reads: string, attr: string) =>
      model.rules.push({ id, priority: 0, when: E.eq(reads, true), actions: [{ do: "hide", attr }] });
    rule("r1", "a", "b");
    rule("r2", "b", "a");
    const both = acrossGraph(model, edgesOf(model));
    expect(nodeKeysOf(both, { kind: "attribute", id: "a" })).toHaveLength(2);
    for (const e of both.edges) expect(placeOf(both, e).direction).toBe("forward");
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
      "larghezza > 4.500 e Tipologia ≠ Fisso",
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
    expect(modelGraph(emptyDraft("p", "P").model)).toEqual({ nodes: [], edges: [], titles: [] });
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
