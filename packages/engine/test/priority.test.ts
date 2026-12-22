/**
 * Priority and evaluation order (roadmap F1.3.2): defaults apply highest priority first, ties
 * break by id, the state says which rule's default won, and the model warns about ties that matter.
 */
import { describe, expect, it } from "vitest";
import { E } from "../src/ast.ts";
import { availableValues, compile, validateModel } from "../src/engine.ts";
import type { ProductModelInput } from "../src/schema.ts";

const model = (pa: number, pb: number): ProductModelInput => ({
  schemaVersion: 1,
  id: "awning",
  version: 1,
  label: "Awning",
  attributes: [
    { id: "motor", type: "boolean" },
    { id: "fabric", type: "enum", options: [{ id: "acrylic" }, { id: "pvc" }], default: "acrylic" },
  ],
  rules: [
    {
      id: "b_motor_pvc",
      priority: pb,
      when: E.ref("motor"),
      actions: [{ do: "setDefault", attr: "fabric", value: "pvc" }],
    },
    {
      id: "a_motor_acrylic",
      priority: pa,
      when: E.ref("motor"),
      actions: [{ do: "setDefault", attr: "fabric", value: "acrylic" }],
    },
  ],
});

const fabric = (m: ProductModelInput, motor: boolean) =>
  availableValues(compile(m), { motor }).attributes.find((a) => a.id === "fabric")!;

describe("default priority", () => {
  it("applies the highest priority and says which rule won", () => {
    expect(fabric(model(1, 5), true)).toMatchObject({ value: "pvc", source: "default", defaultFrom: "b_motor_pvc" });
    expect(fabric(model(5, 1), true)).toMatchObject({
      value: "acrylic",
      source: "default",
      defaultFrom: "a_motor_acrylic",
    });
  });

  it("falls back to the attribute's own default, the lowest priority", () => {
    expect(fabric(model(1, 5), false)).toMatchObject({ value: "acrylic", defaultFrom: "attribute:fabric" });
  });

  it("breaks ties by id, whatever the declaration order, and warns about it", () => {
    const tied = model(3, 3);
    const reversed = { ...tied, rules: [...tied.rules!].reverse() };
    expect(fabric(tied, true).defaultFrom).toBe("a_motor_acrylic");
    expect(fabric(reversed, true).defaultFrom).toBe("a_motor_acrylic");
    expect(validateModel(compile(tied)).diagnostics).toEqual([
      {
        level: "warning",
        code: "ambiguous_defaults",
        message:
          "a_motor_acrylic and b_motor_pvc propose different defaults for fabric with the same priority; a_motor_acrylic wins by id",
        related: ["a_motor_acrylic"],
        where: "b_motor_pvc",
      },
    ]);
    expect(validateModel(compile(model(1, 5))).diagnostics).toEqual([]);
  });
});
