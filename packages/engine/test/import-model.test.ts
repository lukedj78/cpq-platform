// Board D33: a model file becomes the commands that lead the draft to it, and the replayed draft is the file.
import { describe, expect, it } from "vitest";
import { builtInPacks } from "../sectors/packs.ts";
import { type DraftDocument, DraftDocumentSchema, emptyDraft, importCommands, replay } from "../src/index.ts";
import { canonical } from "../src/pack-update.ts";

const all = builtInPacks.flatMap((p) => p.products.map((x) => DraftDocumentSchema.parse(x.document)));
/** What the import leads to: the file, with the identity of the product it goes into. */
const into = (mine: DraftDocument, file: DraftDocument): DraftDocument => ({
  ...file,
  model: { ...file.model, id: mine.model.id, label: mine.model.label, version: mine.model.version },
  priceLists: file.priceLists.map((x) => ({ ...x, productId: mine.model.id })),
});
const lead = (mine: DraftDocument, file: DraftDocument) => {
  const r = replay(mine, importCommands(mine, file));
  if (!r.ok) throw new Error(r.message);
  return r.document;
};

describe("a model file into a draft (D33)", () => {
  it("leads an empty draft, and any product, to any other's model", () => {
    const empty = emptyDraft("nuovo", "Nuovo");
    for (const file of all) {
      expect(canonical(lead(empty, file))).toBe(canonical(into(empty, file)));
      for (const mine of all) expect(canonical(lead(mine, file))).toBe(canonical(into(mine, file)));
    }
  });

  it("has nothing to do for the draft's own model", () => {
    for (const d of all) expect(importCommands(d, d)).toEqual([]);
  });

  it("changes only what differs, and keeps the file's order", () => {
    const mine = all.find((d) => d.model.rules.length > 2 && d.model.attributes.length > 2)!;
    const file = structuredClone(mine);
    file.model.rules.reverse();
    file.model.attributes.reverse();
    file.model.attributes[0]!.label = "Altro nome";
    const commands = importCommands(mine, file);
    expect(commands.filter((c) => c.type === "attribute.update")).toHaveLength(1);
    expect(commands.filter((c) => c.type === "model.reorder")).toHaveLength(1);
    expect(commands.some((c) => c.type === "attribute.remove")).toBe(false);
    expect(canonical(lead(mine, file))).toBe(canonical(file));
  });

  it("frees an id the file uses for another kind of element", () => {
    const base = emptyDraft("p", "P");
    const doc = (model: object) => DraftDocumentSchema.parse({ ...base, model: { ...base.model, ...model } });
    const mine = doc({ attributes: [{ id: "area", type: "integer", min: 1, max: 9 }] });
    const file = doc({
      attributes: [{ id: "lato", type: "integer", min: 1, max: 9 }],
      formulas: [{ id: "area", label: "Area", expr: { k: "ref", id: "lato" } }],
    });
    expect(canonical(lead(mine, file))).toBe(canonical(file));
  });
});
