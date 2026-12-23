import { type Expr, ProductModelSchema } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import {
  type ConditionGroup,
  constraintFromExpr,
  constraintToExpr,
  forbidden,
  groupFromExpr,
  groupToExpr,
  readsOf,
  undecided,
} from "../lib/model/conditions";

const g = (join: "all" | "any", ...conditions: ConditionGroup["conditions"]): ConditionGroup => ({ join, conditions });

describe("condition builder ⇄ expression AST", () => {
  it.each([
    g("all"),
    g("all", { attr: "larghezza", op: ">", value: 5000 }),
    g("all", { attr: "materiale", op: "in", value: ["acciaio", "inox"] }, { attr: "motore", op: "==", value: true }),
    g("any", { attr: "colore", op: "notIn", value: ["ral_9010"] }, { attr: "accessori", op: "has", value: "oblo" }),
  ])("round-trips %j", (group) => {
    expect(groupFromExpr(groupToExpr(group))).toEqual(group);
  });

  it("constraints are when → must", () => {
    const when = g("all", { attr: "larghezza", op: ">", value: 5000 });
    const must = g("all", { attr: "motore", op: "in", value: ["industriale"] });
    expect(constraintToExpr(when, must).k).toBe("implies");
    expect(constraintFromExpr(constraintToExpr(when, must))).toEqual({ when, must });
    expect(constraintFromExpr(constraintToExpr(g("all"), must))).toEqual({ when: g("all"), must });
  });

  it("what is forbidden together is written as what must hold: one of them is not so", () => {
    const together = g(
      "all",
      { attr: "materiale", op: "in", value: ["legno"] },
      { attr: "larghezza", op: ">", value: 3000 },
      { attr: "motore", op: "==", value: true },
      { attr: "accessori", op: "has", value: "oblo" },
    );
    const must = g(
      "any",
      { attr: "materiale", op: "notIn", value: ["legno"] },
      { attr: "larghezza", op: "<=", value: 3000 },
      { attr: "motore", op: "==", value: false },
      { attr: "accessori", op: "hasNot", value: "oblo" },
    );
    expect(forbidden(together)).toEqual(must);
    expect(forbidden(must)).toEqual(together);
    expect(groupFromExpr(groupToExpr(must))).toEqual(must);
  });

  it("reports deeper expressions as complex", () => {
    const nested: Expr = { k: "and", xs: [{ k: "or", xs: [{ k: "ref", id: "a" }] }] };
    expect(groupFromExpr(nested)).toBeNull();
  });
});

describe("what a condition can read", () => {
  it("is every attribute, and the formulas that give a number or a yes/no, each with its type", () => {
    const larghezza: Expr = { k: "ref", id: "larghezza" };
    const model = ProductModelSchema.parse({
      schemaVersion: 1,
      id: "finestra",
      version: 1,
      label: "Finestra",
      attributes: [{ id: "larghezza", type: "integer", min: 1, max: 5000 }],
      formulas: [
        { id: "area", label: "Area", expr: { k: "arith", op: "*", a: larghezza, b: larghezza } },
        { id: "grande", expr: { k: "cmp", op: ">", a: larghezza, b: { k: "lit", v: 3000 } } },
      ],
    });
    expect(readsOf(model).map((r) => [r.id, r.label, r.type])).toEqual([
      ["larghezza", undefined, "integer"],
      ["area", "Area", "decimal"],
      ["grande", "grande", "boolean"],
    ]);
  });
});

it("knows a condition whose options are still to be chosen", () => {
  const open = { attr: "colour", op: "in", value: [] as string[] } as const;
  const said = { attr: "width", op: ">", value: 3 } as const;
  expect(undecided(groupToExpr({ join: "all", conditions: [said, { ...open, value: [] }] }))).toBe(true);
  expect(undecided(groupToExpr({ join: "any", conditions: [{ ...open, op: "notIn", value: [] }] }))).toBe(true);
  expect(undecided(groupToExpr({ join: "all", conditions: [said, { ...open, value: ["red"] }] }))).toBe(false);
  expect(undecided(groupToExpr({ join: "all", conditions: [] }))).toBe(false);
});
