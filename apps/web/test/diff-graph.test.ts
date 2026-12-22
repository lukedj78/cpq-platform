import { type DraftDocument, diffVersions } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { changeOfNode, difference, diffGraph } from "../lib/model/diff-graph";

const over = (id: string, n: number) => ({
  k: "cmp" as const,
  op: ">" as const,
  a: { k: "ref" as const, id },
  b: { k: "lit" as const, v: n },
});
const yes = (id: string, module: string) => ({ id, label: id, module, type: "boolean" as const, required: false });
const width = (max: number) => ({
  id: "larghezza",
  label: "Larghezza",
  module: "misure",
  type: "quantity" as const,
  unit: "mm",
  integer: true,
  min: 1000,
  max,
  required: true,
});
const rule = (id: string, n: number, attr: string) => ({
  id,
  priority: 0,
  when: over("larghezza", n),
  actions: [{ do: "require" as const, attr, values: [true] }],
});
const version = (model: Partial<DraftDocument["model"]>) =>
  ({
    schemaVersion: 1,
    model: {
      id: "p",
      label: "P",
      version: 1,
      attributes: [],
      modules: [],
      formulas: [],
      rules: [],
      constraints: [],
      ...model,
    },
    priceLists: [],
  }) as unknown as DraftDocument;

const modules = [
  { id: "misure", label: "Misure" },
  { id: "extra", label: "Extra" },
];
const before = version({
  modules,
  attributes: [width(6000), yes("montante", "extra"), yes("sensore", "extra")] as never,
  rules: [rule("r_montante", 4500, "montante"), rule("r_sensore", 3000, "sensore")] as never,
});
const after = version({
  modules: [...modules, { id: "luci", label: "Luci" }],
  attributes: [width(7000), yes("montante", "extra"), yes("sensore", "extra"), yes("led", "luci")] as never,
  rules: [rule("r_montante", 4200, "montante"), rule("r_led", 2000, "led")] as never,
});
const { changes } = diffVersions(before, after);

describe("two versions on one map (D40)", () => {
  const graph = diffGraph(before.model, after.model, changes);
  const of = (key: string) => {
    const node = graph.nodes.find((n) => n.key === key);
    return node ? changeOfNode(graph, node) : "not drawn";
  };

  it("draws what came in, what changed and what went", () => {
    expect(of("rule:r_montante")).toBe("modified");
    expect(of("rule:r_led")).toBe("added");
    expect(of("rule:r_sensore")).toBe("removed");
    expect(of("module:luci")).toBe("added");
  });

  it("marks a module by its attributes, and leaves alone what stayed the same", () => {
    expect(of("module:misure")).toBe("modified");
    expect(of("module:extra")).toBeUndefined();
  });

  it("tells the links of only one version", () => {
    expect(graph.links.get("reads:attribute:larghezza>rule:r_sensore")).toBe("removed");
    expect(graph.links.get("reads:attribute:larghezza>rule:r_led")).toBe("added");
    expect(graph.links.has("reads:attribute:larghezza>rule:r_montante")).toBe(false);
    expect(graph.edges).toHaveLength(6);
  });

  it("keeps only the changes with what they touch", () => {
    const stays = { ...rule("r_uguale", 1500, "sensore") };
    const a = version({ ...before.model, rules: [...before.model.rules, stays] as never });
    const b = version({ ...after.model, rules: [...after.model.rules, stays] as never });
    const all = diffGraph(a.model, b.model, diffVersions(a, b).changes);
    const only = diffGraph(a.model, b.model, diffVersions(a, b).changes, true);
    expect(all.nodes.some((n) => n.key === "rule:r_uguale")).toBe(true);
    expect(only.nodes.some((n) => n.key === "rule:r_uguale")).toBe(false);
    expect(only.nodes.some((n) => n.key === "rule:r_montante")).toBe(true);
    const drawn = new Set(only.nodes.flatMap((n) => [n.key, ...n.attributes.map((x) => `attribute:${x.id}`)]));
    for (const e of only.edges)
      for (const end of [e.source, e.target]) expect(drawn.has(`${end.kind}:${end.id}`)).toBe(true);
  });

  it("compares the first version with nothing", () => {
    const first = diffGraph(null, after.model, diffVersions(version({}), after).changes);
    expect(first.nodes.every((n) => changeOfNode(first, n) === "added")).toBe(true);
    expect([...first.links.values()].every((l) => l === "added")).toBe(true);
  });

  it("says only the words that differ", () => {
    expect(difference("Larghezza > 4500", "Larghezza > 4200")).toEqual(["4500", "4200"]);
    expect(difference("a e b", "a e b e c")).toEqual(["b", "b e c"]);
    expect(difference("0", "10")).toEqual(["0", "10"]);
  });
});
