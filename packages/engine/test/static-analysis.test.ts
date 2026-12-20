/**
 * Static analysis of rules (roadmap F1.3.3): references, cycles, unreachable rules and
 * contradictions are found when the model is validated, before anyone configures it.
 */
import { describe, expect, it } from "vitest";
import { E } from "../src/ast.ts";
import { compile, validateModel } from "../src/engine.ts";
import type { ProductModelInput } from "../src/schema.ts";

const base: ProductModelInput = {
  schemaVersion: 1,
  id: "awning",
  version: 1,
  label: "Awning",
  attributes: [
    { id: "width", type: "integer", min: 1000, max: 6000 },
    { id: "motor", type: "boolean" },
    { id: "fabric", type: "enum", options: [{ id: "acrylic" }, { id: "pvc" }, { id: "mesh" }] },
    { id: "frame", type: "enum", options: [{ id: "light" }, { id: "heavy" }] },
  ],
};

const codes = (model: ProductModelInput) =>
  validateModel(compile(model)).diagnostics.map((d) => [d.code, d.where, d.message]);

describe("static analysis of rules", () => {
  it("reports unknown references and formula cycles as errors", () => {
    const cycle = validateModel(
      compile({
        ...base,
        formulas: [
          { id: "a", expr: E.add(E.ref("b"), 1) },
          { id: "b", expr: E.add(E.ref("a"), 1) },
        ],
      }),
    );
    expect(cycle.ok).toBe(false);
    expect(cycle.diagnostics.map((d) => d.code)).toContain("formula_cycle");
    const unknown = validateModel(
      compile({
        ...base,
        rules: [{ id: "r", when: E.ref("motor"), actions: [{ do: "require", attr: "colour", values: ["red"] }] }],
      }),
    );
    expect(unknown.ok).toBe(false);
    expect(unknown.diagnostics.map((d) => d.code)).toContain("unknown_reference");
  });

  it("finds a rule whose condition clashes with a constraint", () => {
    expect(
      codes({
        ...base,
        constraints: [
          {
            id: "narrow_mesh",
            severity: "hard",
            expr: E.implies(E.eq("fabric", "mesh"), E.cmp("<=", "width", 3000)),
            message: "",
          },
        ],
        rules: [
          {
            id: "wide_mesh",
            when: E.and(E.eq("fabric", "mesh"), E.cmp(">", "width", 4000)),
            actions: [{ do: "require", attr: "frame", values: ["heavy"] }],
          },
        ],
      }),
    ).toEqual([["unreachable_rule", "wide_mesh", "rule wide_mesh can never fire"]]);
  });

  it("finds a hide rule that can never apply", () => {
    expect(
      codes({
        ...base,
        rules: [
          {
            id: "hide_frame",
            when: E.cmp(">", "width", 9000),
            actions: [{ do: "hide", attr: "frame" }],
          },
        ],
      }),
    ).toEqual([["unreachable_rule", "hide_frame", "rule hide_frame can never hide frame"]]);
  });

  it("finds two rules that contradict each other when both apply", () => {
    expect(
      codes({
        ...base,
        rules: [
          { id: "motor_heavy", when: E.ref("motor"), actions: [{ do: "require", attr: "frame", values: ["heavy"] }] },
          {
            id: "pvc_light",
            when: E.eq("fabric", "pvc"),
            actions: [{ do: "exclude", attr: "frame", values: ["heavy"] }],
          },
        ],
      }),
    ).toEqual([
      ["conflicting_rules", "motor_heavy", "rules motor_heavy and pvc_light contradict each other when both apply"],
    ]);
  });

  it("stays quiet when the conditions exclude each other or the rules agree", () => {
    expect(
      codes({
        ...base,
        rules: [
          {
            id: "pvc_heavy",
            when: E.eq("fabric", "pvc"),
            actions: [{ do: "require", attr: "frame", values: ["heavy"] }],
          },
          {
            id: "mesh_light",
            when: E.eq("fabric", "mesh"),
            actions: [{ do: "require", attr: "frame", values: ["light"] }],
          },
          {
            id: "pvc_motor",
            when: E.and(E.ref("motor"), E.eq("fabric", "pvc")),
            actions: [{ do: "exclude", attr: "frame", values: ["light"] }],
          },
        ],
      }),
    ).toEqual([]);
  });
});
