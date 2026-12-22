import { readFileSync } from "node:fs";
import { checkDraft, DraftDocumentSchema, E } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { aroundFindings, dependencyGraph, effectOf, findingsOf } from "@/lib/model/dependency-graph";

const pb300 = DraftDocumentSchema.parse({
  model: JSON.parse(
    readFileSync(
      new URL("../../../packages/engine/sectors/json/tende-pergole/pb_300.model.json", import.meta.url),
      "utf8",
    ),
  ),
}).model;
const against = {
  ...pb300,
  rules: [
    ...pb300.rules,
    {
      id: "r_03",
      priority: 0,
      when: E.eq("lamelle", "fisse"),
      actions: [{ do: "exclude" as const, attr: "montante_centrale", values: [true] }],
    },
  ],
};
const verdict = (model: typeof pb300) => checkDraft(DraftDocumentSchema.parse({ model })).diagnostics;

describe("the dependency graph (D38)", () => {
  it("draws what is read on the left, what only follows from a Rule on the right, the same every time", () => {
    const g = dependencyGraph(pb300);
    const at = (key: string) => g.nodes.find((n) => n.key === key)?.x ?? -1;
    expect(at("attribute:larghezza")).toBe(0);
    expect(at("rule:r_07")).toBeGreaterThan(at("attribute:larghezza"));
    expect(dependencyGraph(pb300)).toEqual(g);
    // An attribute nothing reads or changes is no dependency.
    const linked = new Set(
      g.edges.flatMap((e) => [`${e.source.kind}:${e.source.id}`, `${e.target.kind}:${e.target.id}`]),
    );
    expect(g.nodes.filter((n) => n.ref.kind === "attribute").every((n) => linked.has(n.key))).toBe(true);
  });

  it("draws no node over another", () => {
    const { nodes } = dependencyGraph(against);
    for (const a of nodes)
      for (const b of nodes)
        if (a !== b && a.x === b.x) expect(a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
  });

  it("names both Rules of a conflict and the attribute they disagree on", () => {
    const [conflict] = findingsOf(against, verdict(against), []);
    expect(conflict).toMatchObject({ kind: "conflict", over: "montante_centrale" });
    expect(conflict?.refs.map((r) => r.id).sort()).toEqual(["r_03", "r_07"]);
    expect(effectOf(against, "r_07", "montante_centrale")).toBe("sets");
    expect(effectOf(against, "r_03", "montante_centrale")).toBe("limits");
  });

  it("puts what nothing fired last, and keeps around the problems only what they touch", () => {
    const found = findingsOf(against, verdict(against), ["r_07"]);
    expect(found.at(-1)).toMatchObject({ kind: "unused", refs: [{ kind: "rule", id: "r_07" }] });
    const near = aroundFindings(against, found);
    expect(near.has("attribute:larghezza")).toBe(true);
    expect(near.has("attribute:colore")).toBe(false);
    expect(dependencyGraph(against, near).nodes).toHaveLength(near.size);
  });
});
