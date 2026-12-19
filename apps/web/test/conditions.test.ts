import type { Expr } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import {
  type ConditionGroup,
  constraintFromExpr,
  constraintToExpr,
  groupFromExpr,
  groupToExpr,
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

  it("reports deeper expressions as complex", () => {
    const nested: Expr = { k: "and", xs: [{ k: "or", xs: [{ k: "ref", id: "a" }] }] };
    expect(groupFromExpr(nested)).toBeNull();
  });
});
