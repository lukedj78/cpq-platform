import { E, type Expr } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import {
  addCondition,
  at,
  leavesOf,
  negate,
  partOf,
  put,
  remove,
  ruleGraph,
  ruleLines,
  wrap,
} from "@/lib/model/rule-tree";

const wide = E.cmp(">", "larghezza", 4500);
const rain = E.eq("sensore", true);
const motor = E.in("comando", "motore");
const when: Expr = E.and(wide, E.or(rain, motor));

describe("a Rule's condition as a tree (D37)", () => {
  it("finds and changes a part by its path, and leaves the rest as it was", () => {
    expect(at(when, [1, 0])).toEqual(rain);
    expect(put(when, [1, 0], wide)).toEqual(E.and(wide, E.or(wide, motor)));
    expect(at(when, [4])).toBeUndefined();
  });

  it("adds in the chosen group, or beside the chosen condition", () => {
    expect(addCondition(E.lit(true), [], wide)).toEqual({ when: wide, path: [] });
    expect(addCondition(wide, [], rain)).toEqual({ when: E.and(wide, rain), path: [1] });
    expect(addCondition(when, [1], wide)).toEqual({ when: E.and(wide, E.or(rain, motor, wide)), path: [1, 2] });
    expect(addCondition(when, [1, 0], wide).path).toEqual([1, 2]);
  });

  it("puts a group round a part", () => {
    expect(wrap(when, [0], "or", rain)).toEqual({ when: E.and(E.or(wide, rain), E.or(rain, motor)), path: [0, 1] });
  });

  it("never leaves a group with one part or none", () => {
    expect(remove(when, [1, 0])).toEqual(E.and(wide, motor));
    expect(remove(when, [1])).toEqual(wide);
    expect(remove(wide, [])).toEqual(E.lit(true));
    expect(remove(E.not(E.or(rain, motor)), [0])).toEqual(E.lit(true));
  });

  it("says the opposite, and twice says the same", () => {
    expect(negate(wide)).toEqual(E.cmp("<=", "larghezza", 4500));
    for (const e of [wide, rain, motor, E.or(rain, motor), E.has("extra", "led")]) expect(negate(negate(e))).toEqual(e);
    expect(partOf(negate(E.or(rain, motor))).kind).toBe("not");
  });

  it("lays every part out once, no two on top of each other, and always in the same place", () => {
    const rule = { when, actions: [{ do: "require" as const, attr: "montante", values: [true] }] };
    const { nodes, lines } = ruleGraph(rule);
    expect(ruleGraph(rule)).toEqual({ nodes, lines });
    expect(new Set(nodes.map((n) => n.key)).size).toBe(nodes.length);
    expect(nodes.filter((n) => n.kind === "condition")).toHaveLength(leavesOf(when).length);
    for (const a of nodes)
      for (const b of nodes)
        if (a !== b)
          expect(
            a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height,
            `${a.key} ${b.key}`,
          ).toBe(false);
    const keys = new Set(nodes.map((n) => n.key));
    for (const l of lines) expect(keys.has(l.from) && keys.has(l.to)).toBe(true);
  });

  it("writes the Rule out", () => {
    const text = (e: Expr) => (e === wide ? "larghezza > 4500" : e === rain ? "sensore" : "comando");
    expect(ruleLines({ when, actions: [{ do: "require", attr: "montante", values: [true] }] }, text)).toEqual([
      "when all(",
      "  larghezza > 4500,",
      "  any(",
      "    sensore,",
      "    comando))",
      "then require(montante)",
    ]);
  });
});
