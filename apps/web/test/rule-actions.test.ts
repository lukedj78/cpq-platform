import { describe, expect, it } from "vitest";
import { actionKinds, offeredKinds, retype } from "../lib/model/rule-actions";

const yesNo = { type: "boolean" };
const glass = { type: "enum", options: [{ id: "doppio" }, { id: "triplo" }] };
const width = { type: "quantity", min: 400 };

describe("a Rule's action changed in place (D3)", () => {
  it("keeps the values when the new kind can hold them", () => {
    const require = { do: "require" as const, attr: "vetro", values: ["triplo", "doppio"] };
    expect(retype(require, "exclude", glass)).toEqual({ ...require, do: "exclude" });
    expect(retype(require, "setDefault", glass)).toEqual({ do: "setDefault", attr: "vetro", value: "triplo" });
  });

  it("starts from the attribute's first value when there was none", () => {
    expect(retype({ do: "hide", attr: "vetro" }, "require", glass)).toEqual({
      do: "require",
      attr: "vetro",
      values: ["doppio"],
    });
    expect(retype({ do: "hide", attr: "led" }, "exclude", yesNo)).toEqual({
      do: "exclude",
      attr: "led",
      values: [true],
    });
    expect(retype({ do: "hide", attr: "l" }, "setDefault", width)).toEqual({ do: "setDefault", attr: "l", value: 400 });
  });

  it("offers a measure only what it can hold", () => {
    expect(actionKinds(width)).toEqual(["setDefault", "hide"]);
    expect(actionKinds(glass)).toContain("require");
    // To require is a Constraint's: only a Rule that already does it is offered it.
    expect(offeredKinds(glass)).toEqual(["setDefault", "hide"]);
    expect(offeredKinds(glass, "exclude")).toContain("require");
  });
});
