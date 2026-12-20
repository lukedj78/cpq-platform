/**
 * Diff between two versions (roadmap F1.7.2): added, changed and removed elements, with the
 * fields that changed, in an order that does not depend on how the model was written.
 */
import { describe, expect, it } from "vitest";
import { E } from "../src/ast.ts";
import { type DraftDocument, DraftDocumentSchema } from "../src/commands.ts";
import { diffVersions } from "../src/version-diff.ts";

const v1: DraftDocument = DraftDocumentSchema.parse({
  model: {
    schemaVersion: 1,
    id: "awning",
    version: 1,
    label: "Awning",
    attributes: [
      { id: "width", type: "integer", min: 1000, max: 6000 },
      { id: "motor", type: "boolean" },
    ],
    constraints: [{ id: "max", severity: "hard", expr: E.cmp("<=", "width", 5000), message: "At most 5 m" }],
  },
  priceLists: [
    {
      schemaVersion: 1,
      id: "eur",
      version: 1,
      productId: "awning",
      currency: "EUR",
      rounding: "halfUp",
      vatBasisPoints: 2200,
      rules: [{ type: "fixed", id: "base", label: "Base", amount: 50000 }],
    },
  ],
});

describe("diffVersions", () => {
  it("finds nothing between a version and itself, whatever the order", () => {
    const shuffled = structuredClone(v1);
    shuffled.model.attributes.reverse();
    expect(diffVersions(v1, shuffled)).toEqual({ changes: [], counts: { added: 0, modified: 0, removed: 0 } });
  });

  it("lists added, modified and removed elements with the fields that changed", () => {
    const v2 = structuredClone(v1);
    v2.model.label = "Awning XL";
    v2.model.attributes[0] = { ...v2.model.attributes[0]!, max: 7000 } as never;
    v2.model.attributes.push({ id: "led", type: "boolean" } as never);
    v2.model.constraints = [];
    v2.priceLists[0]!.rules[0] = { ...v2.priceLists[0]!.rules[0]!, amount: 55000 } as never;

    const d = diffVersions(v1, v2);
    expect(d.label).toEqual({ before: "Awning", after: "Awning XL" });
    expect(d.counts).toEqual({ added: 1, modified: 2, removed: 1 });
    expect(d.changes.map((c) => [c.key, c.change, c.fields])).toEqual([
      ["attribute:led", "added", undefined],
      ["attribute:width", "modified", ["max"]],
      ["constraint:max", "removed", undefined],
      ["priceRule:eur/base", "modified", ["amount"]],
    ]);
    expect(d.changes.find((c) => c.key === "constraint:max")?.after).toBeNull();
  });

  it("is the mirror image the other way round", () => {
    const v2 = structuredClone(v1);
    v2.model.attributes.push({ id: "led", type: "boolean" } as never);
    expect(diffVersions(v2, v1).changes.map((c) => [c.key, c.change])).toEqual([["attribute:led", "removed"]]);
  });
});
