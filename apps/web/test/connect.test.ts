import type { Expr } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { connectable, connection, withCondition } from "@/lib/model/connect";
import type { ElementRef } from "@/lib/model/graph";

const model = {
  modules: [{ id: "base" }, { id: "extra" }],
  attributes: [
    { id: "width", type: "integer", module: "base" },
    { id: "led", type: "boolean", module: "base" },
  ],
  formulas: [{ id: "area" }],
  rules: [{ id: "r" }],
  constraints: [{ id: "c" }],
} as never;
const el = (kind: ElementRef["kind"], id: string): ElementRef => ({ kind, id });
const makes = (from: ElementRef, to: ElementRef) => connection(model, from, to)?.makes ?? null;

describe("a line drawn by hand", () => {
  it("means what the two ends make of it", () => {
    expect(makes(el("attribute", "width"), el("rule", "r"))).toBe("condition");
    expect(makes(el("formula", "area"), el("constraint", "c"))).toBe("condition");
    expect(makes(el("rule", "r"), el("attribute", "width"))).toBe("action");
    expect(makes(el("attribute", "width"), el("attribute", "led"))).toBe("new");
    expect(makes(el("attribute", "led"), el("module", "extra"))).toBe("toggle");
  });

  it("reads a Constraint the same from either end", () => {
    const line = { makes: "condition", from: el("attribute", "width"), to: el("constraint", "c") };
    expect(connection(model, line.from, line.to)).toEqual(line);
    expect(connection(model, line.to, line.from)).toEqual(line);
  });

  it("refuses what means nothing", () => {
    expect(makes(el("attribute", "width"), el("attribute", "width"))).toBeNull();
    expect(makes(el("attribute", "width"), el("module", "extra"))).toBeNull();
    expect(makes(el("attribute", "led"), el("module", "base"))).toBeNull();
    expect(makes(el("rule", "r"), el("constraint", "c"))).toBeNull();
    expect(makes(el("module", "base"), el("rule", "r"))).toBeNull();
    expect(makes(el("attribute", "led"), el("module", "-"))).toBeNull();
  });

  it("lists what an element can be joined to", () => {
    expect(connectable(model, el("rule", "r"))).toEqual([el("attribute", "width"), el("attribute", "led")]);
    expect(connectable(model, el("module", "base"))).toEqual([]);
  });

  it("adds a condition to the case or to what must hold", () => {
    const [a, b, c]: Expr[] = ["a", "b", "c"].map((id) => ({ k: "ref", id }));
    if (!a || !b || !c) throw new Error("three");
    expect(withCondition({ k: "lit", v: true }, a, "when")).toEqual(a);
    expect(withCondition(a, b, "must")).toEqual({ k: "and", xs: [a, b] });
    expect(withCondition(a, b, "when")).toEqual({ k: "implies", a: b, b: a });
    expect(withCondition({ k: "implies", a, b }, c, "when")).toEqual({ k: "implies", a: { k: "and", xs: [a, c] }, b });
    expect(withCondition({ k: "implies", a, b }, c, "must")).toEqual({ k: "implies", a, b: { k: "and", xs: [b, c] } });
  });
});
