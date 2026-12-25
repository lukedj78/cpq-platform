import type { DraftDocument } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { edgesOf } from "../lib/model/graph";
import { proposedKeys } from "../lib/model/proposal";

type Model = DraftDocument["model"];
const yes = (id: string, module: string) => ({ id, label: id, module, type: "boolean" as const, required: false });
const width = {
  id: "larghezza",
  label: "Larghezza",
  module: "struttura",
  type: "quantity" as const,
  unit: "mm",
  integer: true,
  min: 1000,
  max: 7000,
  required: true,
};
const model = (extra: Partial<Model> = {}) =>
  ({
    id: "p",
    label: "P",
    version: 1,
    modules: [{ id: "struttura", label: "Struttura" }],
    attributes: [width, yes("montante_centrale", "struttura")],
    formulas: [],
    rules: [],
    constraints: [],
    ...extra,
  }) as unknown as Model;
const r07 = {
  id: "r_07",
  priority: 0,
  when: { k: "cmp", op: ">", a: { k: "ref", id: "larghezza" }, b: { k: "lit", v: 4500 } },
  actions: [{ do: "require", attr: "montante_centrale", values: [true] }],
};

describe("eve's waiting change on the map (F3.7.11)", () => {
  it("names the element a change adds and the links it brings", () => {
    const before = model();
    const after = model({ rules: [r07] } as never);
    const keys = proposedKeys(before, after);
    expect([...keys.nodes]).toEqual(["rule:r_07"]);
    expect(keys.edges.size).toBeGreaterThan(0);
    const had = new Set(edgesOf(before).map((e) => e.id));
    for (const id of keys.edges) expect(had.has(id)).toBe(false);
  });

  it("names an altered element, and nothing when nothing changes", () => {
    const before = model();
    expect(proposedKeys(before, before)).toEqual({ nodes: new Set(), edges: new Set() });
    const wider = model({ attributes: [{ ...width, max: 8000 }, yes("montante_centrale", "struttura")] } as never);
    expect([...proposedKeys(before, wider).nodes]).toEqual(["attribute:larghezza"]);
  });
});
