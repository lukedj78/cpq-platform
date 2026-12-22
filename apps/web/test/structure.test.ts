import { readFileSync } from "node:fs";
import { DraftDocumentSchema } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { LOOSE } from "@/lib/model/graph";
import { structureGraph, structureOf } from "@/lib/model/structure";

const read = (path: string) =>
  DraftDocumentSchema.parse({
    model: JSON.parse(
      readFileSync(new URL(`../../../packages/engine/sectors/json/${path}.model.json`, import.meta.url), "utf8"),
    ),
  }).model;
const pb300 = read("tende-pergole/pb_300");
const pergola = read("tende-pergole/tenda_pergola");

describe("the structure of a product (D39)", () => {
  it("says who provides an attribute and who requires it, from the Rules and Constraints", () => {
    const { modules, shared } = structureOf(pb300);
    expect(shared).toContainEqual({
      id: "larghezza",
      provider: "dimensioni",
      requirers: ["struttura"],
      by: expect.arrayContaining([{ kind: "rule", id: "r_07" }]),
    });
    expect(modules.find((m) => m.id === "struttura")?.requires).toContain("larghezza");
    expect(modules.reduce((n, m) => n + m.attributes, 0)).toBe(pb300.attributes.length);
  });

  it("has nothing uncovered in a whole model, and says what is when an attribute goes", () => {
    expect(structureOf(pergola).shared.filter((s) => s.provider === null)).toEqual([]);
    const without = { ...pb300, attributes: pb300.attributes.filter((a) => a.id !== "larghezza") };
    expect(structureOf(without).shared[0]).toMatchObject({
      id: "larghezza",
      provider: null,
      requirers: ["struttura"],
    });
  });

  it("a module turned on by an attribute of another one requires it", () => {
    const { modules, shared } = structureOf(pergola);
    expect(modules.find((m) => m.id === "illuminazione")?.requires).toContain("led");
    expect(shared.find((s) => s.id === "led")?.by).toContainEqual({ kind: "module", id: "illuminazione" });
  });

  it("reads through formulas, even ones that call each other", () => {
    const ref = (id: string) => ({ k: "ref" as const, id });
    const model = {
      ...pb300,
      rules: [],
      constraints: pb300.constraints
        .slice(0, 1)
        .map((c) => ({ ...c, expr: { k: "and" as const, xs: [ref("a"), ref("montante_centrale")] } })),
      formulas: [
        { id: "a", label: "a", expr: { k: "and" as const, xs: [ref("b"), ref("larghezza")] } },
        { id: "b", label: "b", expr: ref("a") },
      ],
    };
    expect(structureOf(model).shared.map((s) => s.id)).toEqual(["larghezza"]);
  });

  it("keeps the attributes of no module together", () => {
    const loose = { ...pb300, attributes: pb300.attributes.map((a) => ({ ...a, module: undefined })) };
    const { modules, shared } = structureOf(loose);
    expect(modules.at(-1)).toMatchObject({ id: LOOSE, attributes: pb300.attributes.length });
    expect(shared).toEqual([]);
  });

  it("draws no node over another, every link in its lane, the same every time", () => {
    const graph = structureGraph(structureOf(pergola));
    expect(structureGraph(structureOf(pergola))).toEqual(graph);
    expect(graph.edges.every((e) => e.route)).toBe(true);
    for (const a of graph.nodes)
      for (const b of graph.nodes)
        if (a !== b && a.x === b.x) expect(a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
  });
});
