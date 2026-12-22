import { describe, expect, it } from "vitest";
import { builtInPackAt, industryPacks } from "../sectors/packs.ts";
import { checkDraft, type DraftDocument, replay } from "../src/commands.ts";
import { chosenSide, diffPackUpdate, packUpdateCommands } from "../src/pack-update.ts";
import { roundTrip } from "./helpers.ts";

// The pergola pack's product as a pack version shipped it: the base every case starts from.
const base = (): DraftDocument => roundTrip(industryPacks.find((p) => p.sector === "tende-pergole")!.document);

type Doc = DraftDocument;
const attr = (d: Doc, id: string) => d.model.attributes.find((a) => a.id === id)!;
const withMax = (d: Doc, id: string, max: number): Doc => ({
  ...d,
  model: { ...d.model, attributes: d.model.attributes.map((a) => (a.id === id ? { ...a, max } : a)) },
});
const list = (d: Doc) => d.priceLists[0]!;
const withAmount = (d: Doc, rid: string, amount: string): Doc => ({
  ...d,
  priceLists: d.priceLists.map((pl, i) =>
    i === 0 ? { ...pl, rules: pl.rules.map((r) => (r.id === rid ? { ...r, amount } : r)) } : pl,
  ),
});
const withoutRule = (d: Doc, rid: string): Doc => ({
  ...d,
  model: { ...d.model, rules: d.model.rules.filter((r) => r.id !== rid) },
});
const withRule = (
  d: Doc,
  rid: string,
  f: (r: Doc["model"]["rules"][number]) => Doc["model"]["rules"][number],
): Doc => ({
  ...d,
  model: { ...d.model, rules: d.model.rules.map((r) => (r.id === rid ? f(r) : r)) },
});

/** Applies the update's commands to `mine`, as the new draft would. */
function apply(mine: Doc, pack: Doc, choices = {}): Doc {
  const u = diffPackUpdate(base(), pack, mine);
  const r = replay(mine, packUpdateCommands(mine, u, choices));
  if (!r.ok) throw new Error(r.message);
  return r.document;
}

describe("updating a product to a newer pack version (D45, D46)", () => {
  it("nothing to take when the pack did not change", () => {
    const u = diffPackUpdate(base(), base(), withMax(base(), "larghezza", 12000));
    expect(u.changes).toEqual([]);
    expect(u.keptMine).toBe(1);
  });

  it("a change only the pack made is taken by default, and only that changes", () => {
    const pack = withMax(base(), "larghezza", 14000);
    const u = diffPackUpdate(base(), pack, base());
    expect(u.changes).toHaveLength(1);
    expect(u.changes[0]).toMatchObject({
      key: "attribute:larghezza",
      pack: "modified",
      mine: "unchanged",
      conflict: false,
    });
    expect(chosenSide(u.changes[0]!)).toBe("pack");
    const after = apply(base(), pack);
    expect(attr(after, "larghezza")).toMatchObject({ max: 14000 });
    expect(after).toEqual(pack);
  });

  it("a product made before the drawing was copied gets the pack's drawing, even when nothing else changed", () => {
    const old = { ...base(), model: { ...base().model, visual: undefined } };
    const u = diffPackUpdate(base(), base(), old);
    expect(u.changes.map((c) => [c.key, c.pack, c.conflict])).toEqual([["visual", "added", false]]);
    expect(apply(old, base()).model.visual).toEqual(base().model.visual);
  });

  it("the tenant's own changes stay, next to the pack's", () => {
    const mine = withAmount(withMax(base(), "sporgenza", 6500), "mq_tende", "9900");
    const pack = withMax(base(), "larghezza", 14000);
    const u = diffPackUpdate(base(), pack, mine);
    expect(u.changes.map((c) => c.key)).toEqual(["attribute:larghezza"]);
    expect(u.keptMine).toBe(2);
    const after = apply(mine, pack);
    expect(attr(after, "larghezza")).toMatchObject({ max: 14000 });
    expect(attr(after, "sporgenza")).toMatchObject({ max: 6500 });
    expect(list(after).rules.find((r) => r.id === "mq_tende")).toMatchObject({ amount: "9900" });
  });

  it("both sides changed the same price: a conflict, the tenant's side unless they pick the pack's", () => {
    const mine = withAmount(base(), "mq_tende", "5000");
    const pack = withAmount(base(), "mq_tende", "5200");
    const u = diffPackUpdate(base(), pack, mine);
    expect(u.changes).toHaveLength(1);
    expect(u.changes[0]).toMatchObject({
      key: "priceRule:listino_tende_pergole/mq_tende",
      kind: "priceRule",
      priceList: "listino_tende_pergole",
      pack: "modified",
      mine: "modified",
      conflict: true,
    });
    expect(packUpdateCommands(mine, u)).toEqual([]);
    const taken = apply(mine, pack, { "priceRule:listino_tende_pergole/mq_tende": "pack" });
    expect(list(taken).rules.find((r) => r.id === "mq_tende")).toMatchObject({ amount: "5200" });
  });

  it("the same change on both sides is nothing to decide", () => {
    const both = withMax(base(), "larghezza", 14000);
    expect(diffPackUpdate(base(), both, both).changes).toEqual([]);
  });

  it("a rule the pack removes and the tenant changed is a conflict", () => {
    const mine = withRule(base(), "r_motore_sensori", (r) => ({ ...r, priority: 5 }));
    const pack = withoutRule(base(), "r_motore_sensori");
    const [c] = diffPackUpdate(base(), pack, mine).changes;
    expect(c).toMatchObject({ key: "rule:r_motore_sensori", pack: "removed", mine: "modified", conflict: true });
    expect(apply(mine, pack).model.rules.some((r) => r.id === "r_motore_sensori")).toBe(true);
    expect(
      apply(mine, pack, { "rule:r_motore_sensori": "pack" }).model.rules.some((r) => r.id === "r_motore_sensori"),
    ).toBe(false);
  });

  it("a rule the pack removes and the tenant had removed too is nothing to decide", () => {
    const gone = withoutRule(base(), "r_motore_sensori");
    expect(diffPackUpdate(base(), gone, gone).changes).toEqual([]);
  });

  it("a rule the tenant removed and the pack changed is a conflict", () => {
    const mine = withoutRule(base(), "r_motore_sensori");
    const pack = withRule(base(), "r_motore_sensori", (r) => ({ ...r, priority: 9 }));
    const [c] = diffPackUpdate(base(), pack, mine).changes;
    expect(c).toMatchObject({ pack: "modified", mine: "removed", conflict: true });
    // Taking the pack's side brings the rule back.
    expect(
      apply(mine, pack, { "rule:r_motore_sensori": "pack" }).model.rules.find((r) => r.id === "r_motore_sensori"),
    ).toMatchObject({ priority: 9 });
  });

  it("the same id added by both, differently, is a conflict", () => {
    const add = (label: string): Doc => ({
      ...base(),
      model: {
        ...base().model,
        attributes: [...base().model.attributes, { id: "garanzia", type: "boolean", label } as never],
      },
    });
    const [c] = diffPackUpdate(base(), add("Garanzia estesa"), add("Garanzia 5 anni")).changes;
    expect(c).toMatchObject({ key: "attribute:garanzia", pack: "added", mine: "added", conflict: true });
  });

  it("a new attribute and a rule that uses it come in, in an order the commands accept", () => {
    const b = base();
    const pack: Doc = {
      ...b,
      model: {
        ...b.model,
        attributes: [...b.model.attributes, { id: "frangivento", type: "boolean" } as never],
        rules: [
          ...b.model.rules,
          {
            id: "r_frangivento",
            priority: 0,
            when: { k: "ref", id: "frangivento" },
            actions: [{ do: "require", attr: "sensore_vento", values: [true] }],
          } as never,
        ],
      },
    };
    const u = diffPackUpdate(b, pack, b);
    expect(u.changes.map((c) => c.key)).toEqual(["attribute:frangivento", "rule:r_frangivento"]);
    const after = apply(b, pack);
    expect(checkDraft(after).diagnostics.filter((d) => d.level === "error")).toEqual([]);
    // And going back removes the rule before the attribute it refers to.
    const back = diffPackUpdate(pack, b, pack);
    const cmds = packUpdateCommands(pack, back);
    expect(cmds.map((c) => c.type)).toEqual(["rule.remove", "attribute.remove"]);
  });

  it("a price rule whose new list is not taken is left out with it", () => {
    const b = base();
    const extra = { ...list(b), id: "listino_2027", rules: [{ ...list(b).rules[0]!, id: "telo_base" }] };
    const pack: Doc = { ...b, priceLists: [...b.priceLists, extra] };
    const u = diffPackUpdate(b, pack, b);
    expect(u.changes.map((c) => c.key)).toEqual(["priceList:listino_2027", "priceRule:listino_2027/telo_base"]);
    expect(
      apply(b, pack)
        .priceLists.find((x) => x.id === "listino_2027")
        ?.rules.map((r) => r.id),
    ).toEqual(["telo_base"]);
    const without = apply(b, pack, { "priceList:listino_2027": "mine" });
    expect(without.priceLists.map((x) => x.id)).toEqual(["listino_tende_pergole"]);
  });

  it("removing a price list the tenant changed a price in is a conflict", () => {
    const b = base();
    const mine = withAmount(b, "mq_tende", "5000");
    const pack: Doc = { ...b, priceLists: [] };
    const listChange = diffPackUpdate(b, pack, mine).changes.find((c) => c.kind === "priceList");
    expect(listChange).toMatchObject({ pack: "removed", conflict: true });
    expect(apply(mine, pack).priceLists).toHaveLength(1);
  });

  it("keeping the tenant's side everywhere changes nothing", () => {
    const mine = withAmount(withMax(base(), "sporgenza", 6500), "mq_tende", "5000");
    const pack = withAmount(withMax(withoutRule(base(), "r_tende_altezza"), "larghezza", 14000), "mq_tende", "5200");
    const u = diffPackUpdate(base(), pack, mine);
    const allMine = Object.fromEntries(u.changes.map((c) => [c.key, "mine" as const]));
    expect(packUpdateCommands(mine, u, allMine)).toEqual([]);
    expect(apply(mine, pack, allMine)).toEqual(mine);
  });

  it("taking the pack everywhere on an untouched product gives the pack's product", () => {
    const pack = withAmount(withMax(withoutRule(base(), "r_tende_altezza"), "larghezza", 14000), "mq_tende", "5200");
    expect(apply(base(), pack)).toEqual(pack);
  });

  it("the product's name is always the tenant's", () => {
    const mine = { ...base(), model: { ...base().model, label: "Tenda TP-100" } };
    const pack = { ...base(), model: { ...base().model, label: "Tenda a pergola 2027" } };
    expect(diffPackUpdate(base(), pack, mine).changes).toEqual([]);
  });

  it("is deterministic: same documents, same changes and commands", () => {
    const mine = withAmount(base(), "mq_tende", "5000");
    const pack = withAmount(withMax(base(), "larghezza", 14000), "mq_tende", "5200");
    const a = diffPackUpdate(base(), pack, mine);
    const b = diffPackUpdate(roundTrip(base()), roundTrip(pack), roundTrip(mine));
    expect(b).toEqual(a);
    expect(packUpdateCommands(mine, b)).toEqual(packUpdateCommands(mine, a));
  });
});

describe("a pack update keeps the pack's order", () => {
  it("v1 to v2 of the pergola gives the steps and fields of a fresh v2 product", () => {
    const v1 = builtInPackAt("tende-pergole", 1)!.products[0]!.document;
    const v2 = builtInPackAt("tende-pergole", 2)!.products[0]!.document;
    const update = diffPackUpdate(v1, v2, v1);
    const r = replay(v1, packUpdateCommands(v1, update));
    if (!r.ok) throw new Error(r.message);
    expect(r.document.model.modules.map((m) => m.id)).toEqual(v2.model.modules.map((m) => m.id));
    expect(r.document.model.attributes.map((a) => a.id)).toEqual(v2.model.attributes.map((a) => a.id));
  });
});
