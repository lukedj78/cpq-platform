import { type DraftDocument, E } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { blankLogic, elementOfLogic, logicOf, withLogic } from "../lib/model/logic";

const rule = { id: "r", label: "R", priority: 3, when: E.ref("motor"), actions: [{ do: "hide", attr: "motor" }] };
const constraint = { id: "c", module: "m", severity: "soft", expr: E.ref("motor"), message: { it: "Ciao" } };
const model = { rules: [rule], constraints: [constraint] } as unknown as DraftDocument["model"];

describe("a Rule and a Constraint in the builder", () => {
  it("go there and back unchanged, with nothing of the other kind left on them", () => {
    const r = logicOf(model, "rule", "r");
    const c = logicOf(model, "constraint", "c");
    if (!r || !c) throw new Error("missing");
    expect(elementOfLogic("rule", r)).toEqual(rule);
    expect(elementOfLogic("constraint", c)).toEqual(constraint);
    expect(withLogic(model, "constraint", c)).toEqual(model);
    expect(logicOf(model, "rule", "c")).toBeUndefined();
  });

  it("a new one is added after the others", () => {
    const next = withLogic(model, "constraint", { ...blankLogic, id: "d" });
    expect(next.constraints.map((x) => x.id)).toEqual(["c", "d"]);
    expect(next.rules).toBe(model.rules);
  });
});
