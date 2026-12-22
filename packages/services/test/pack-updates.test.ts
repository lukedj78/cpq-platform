// A product made from an industry pack takes a newer version of the pack (boards D45, D46): the
// comparison is read-only, by tenant, and only a newer published version is offered.
import { schema, withTenant } from "@cpq-platform/db";
import { builtInPacks } from "@cpq-platform/engine/packs";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { modelService as m } from "../src/models.ts";
import { parseSource, packUpdateService as updates } from "../src/pack-updates.ts";
import { platformPackService as packs } from "../src/packs.ts";
import type { PlatformContext } from "../src/platform.ts";
import { code, ctx, line, modeler, owner, sales, setup } from "./harness.ts";

const op: PlatformContext = { userId: "op-luca", role: "platform-owner" };
const date = "2026-12-20";
const walks = 30;
const pergola = builtInPacks.find((p) => p.id === "tende-pergole")!;
/** The version uploaded after the built-in one. */
const NEXT = pergola.version + 1;

/** The built-in pergola pack as a v2 upload: wider, and a dearer square metre of awning. */
function v2(): Record<string, string> {
  const files = { ...pergola.files };
  files["pack.json"] = JSON.stringify({ ...JSON.parse(files["pack.json"]!), version: NEXT });
  const model = JSON.parse(files["tenda_pergola.model.json"]!);
  model.attributes.find((a: { id: string }) => a.id === "larghezza").max = 14000;
  files["tenda_pergola.model.json"] = JSON.stringify(model);
  const prices = JSON.parse(files["tenda_pergola.prices.json"]!);
  const rule = prices[0].rules.find((r: { id: string }) => r.id === "mq_tende");
  rule.amount = String(BigInt(rule.amount) + 200n);
  files["tenda_pergola.prices.json"] = JSON.stringify(prices);
  return files;
}

async function seeded() {
  const db = await setup();
  await db.insert(schema.organization).values([{ id: "org-b", name: "Ferri", slug: "ferri", createdAt: new Date() }]);
  return db;
}

/** A pergola product from the built-in v1, published, with the tenant's own price for mq_tende. */
async function published(db: Awaited<ReturnType<typeof seeded>>, ownPrice = true) {
  const product = await m.createFromPack(db, modeler, {
    configuratorId: await line(db),
    packId: "tende-pergole/tenda_pergola",
  });
  await m.requestReview(db, modeler, product.id);
  await m.approve(db, owner, product.id);
  await m.publish(db, modeler, product.id);
  if (ownPrice) {
    const draft = await m.getDraft(db, modeler, product.id);
    const rule = draft.document.priceLists[0]!.rules.find((r) => r.id === "mq_tende")!;
    await m.applyCommand(db, modeler, product.id, {
      type: "priceRule.update",
      priceList: draft.document.priceLists[0]!.id,
      rule: { ...rule, amount: "1" },
    });
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    await m.publish(db, modeler, product.id);
  }
  return product;
}

describe("pack updates", () => {
  it("reads the source a product keeps", () => {
    expect(parseSource("tende-pergole@1")).toEqual({ packId: "tende-pergole", version: 1 });
    expect(parseSource(null)).toBeNull();
    expect(parseSource("tende-pergole")).toBeNull();
  });

  it("a window made before drawings were copied is offered the pack's drawing (Serramenti, F3.10)", async () => {
    const db = await seeded();
    const product = await m.createFromPack(db, modeler, {
      configuratorId: await line(db),
      packId: "serramenti/finestra",
    });
    await m.applyCommand(db, modeler, product.id, { type: "visual.set", visual: null });
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    await m.publish(db, modeler, product.id);
    await withTenant(db, { organizationId: "org-a" }, (tx) =>
      tx.update(schema.products).set({ sourcePack: "serramenti@1" }).where(eq(schema.products.id, product.id)),
    );
    const offered = await updates.preview(db, modeler, product.id);
    expect(offered?.update.changes.find((c) => c.key === "visual")).toMatchObject({ pack: "added", conflict: false });
  });

  it("nothing is offered while the pack has no newer published version", async () => {
    const db = await seeded();
    const product = await published(db);
    expect(await updates.available(db, modeler, product.id)).toBeNull();
    // An uploaded draft is not an update yet.
    await packs.upload(db, op, v2(), { date, walks });
    expect(await updates.available(db, modeler, product.id)).toBeNull();
  });

  it("a newer published version is offered: the pack's changes, and a conflict on the tenant's own price", async () => {
    const db = await seeded();
    const product = await published(db);
    await packs.upload(db, op, v2(), { date, walks });
    await packs.publish(db, op, "tende-pergole", NEXT, { date, walks });

    const summary = await updates.available(db, modeler, product.id);
    expect(summary).toMatchObject({
      packId: "tende-pergole",
      packName: "Tende e pergole",
      from: pergola.version,
      to: NEXT,
      changes: 2,
      conflicts: 1,
      blocked: null,
      openDraft: null,
    });
    const preview = (await updates.preview(db, modeler, product.id))!;
    expect(preview.update.changes.map((c) => [c.key, c.conflict])).toEqual([
      ["attribute:larghezza", false],
      ["priceRule:listino_tende_pergole/mq_tende", true],
    ]);
  });

  it("a second product from the same template (tenda_pergola_2) is offered the update too", async () => {
    const db = await seeded();
    await published(db, false);
    const second = await m.createFromPack(db, modeler, {
      configuratorId: await line(db),
      packId: "tende-pergole/tenda_pergola",
      key: "tenda_pergola_2",
    });
    await m.requestReview(db, modeler, second.id);
    await m.approve(db, owner, second.id);
    await m.publish(db, modeler, second.id);
    await packs.upload(db, op, v2(), { date, walks });
    await packs.publish(db, op, "tende-pergole", NEXT, { date, walks });
    const preview = (await updates.preview(db, modeler, second.id))!;
    expect(preview.update.changes.map((c) => [c.key, c.conflict])).toEqual([
      ["attribute:larghezza", false],
      ["priceRule:listino_tende_pergole/mq_tende", false],
    ]);
  });

  it("an open draft blocks the update until it is published or discarded", async () => {
    const db = await seeded();
    const product = await published(db, false);
    await packs.upload(db, op, v2(), { date, walks });
    await packs.publish(db, op, "tende-pergole", NEXT, { date, walks });
    await m.applyCommand(db, modeler, product.id, { type: "product.rename", label: "Tenda TP-100" });
    const draft = await m.getDraft(db, modeler, product.id);
    expect(await updates.available(db, modeler, product.id)).toMatchObject({
      changes: 2,
      conflicts: 0,
      blocked: "open_draft",
      openDraft: draft.number,
    });
  });

  it("a product never published is not updated: it is still the pack's copy being reviewed", async () => {
    const db = await seeded();
    const product = await m.createFromPack(db, modeler, {
      configuratorId: await line(db),
      packId: "tende-pergole/tenda_pergola",
    });
    await packs.upload(db, op, v2(), { date, walks });
    await packs.publish(db, op, "tende-pergole", NEXT, { date, walks });
    expect(await updates.available(db, modeler, product.id)).toMatchObject({ blocked: "unpublished" });
  });

  it("a withdrawn version is never offered", async () => {
    const db = await seeded();
    const product = await published(db);
    await packs.upload(db, op, v2(), { date, walks });
    await packs.publish(db, op, "tende-pergole", NEXT, { date, walks });
    await packs.withdraw(db, op, "tende-pergole", NEXT, "Dati sbagliati");
    expect(await updates.available(db, modeler, product.id)).toBeNull();
  });

  it("another tenant's product is not found", async () => {
    const db = await seeded();
    const product = await published(db);
    expect(await code(updates.available(db, ctx("u-b", "owner", "org-b"), product.id))).toBe("not_found");
  });

  it("the update becomes the draft: the pack's change taken, the tenant's price kept, then published as usual", async () => {
    const db = await seeded();
    const product = await published(db);
    await packs.upload(db, op, v2(), { date, walks });
    await packs.publish(db, op, "tende-pergole", NEXT, { date, walks });
    const before = await m.getLatestVersion(db, modeler, product.id);
    const draft = await m.getDraft(db, modeler, product.id);

    const made = await updates.createDraft(db, modeler, product.id);
    expect(made).toEqual({ draftNumber: draft.number, commands: 1, packUpdate: `tende-pergole@${NEXT}` });
    const after = await m.getDraft(db, modeler, product.id);
    expect(after.document.model.attributes.find((a) => a.id === "larghezza")).toMatchObject({ max: 14000 });
    expect(after.document.priceLists[0]!.rules.find((r) => r.id === "mq_tende")).toMatchObject({ amount: "1" });
    expect((await m.history(db, modeler, product.id)).map((c) => c.channel)).toEqual(["pack"]);
    // The draft is open now: a second update waits, and the summary says why.
    expect(await updates.available(db, modeler, product.id)).toMatchObject({ blocked: "update_draft" });
    expect(await code(updates.createDraft(db, modeler, product.id))).toBe("conflict");

    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    await m.publish(db, modeler, product.id);
    // The product now comes from v2: nothing more to offer. The earlier version did not change.
    expect(await updates.available(db, modeler, product.id)).toBeNull();
    const [p] = await m.listProducts(db, modeler);
    expect(p!.sourcePack).toBe(`tende-pergole@${NEXT}`);
    expect((await m.getVersion(db, modeler, before!.id)).document).toEqual(before!.document);
  });

  it("taking the pack's side of a conflict, and refusing unknown choices or nothing to take", async () => {
    const db = await seeded();
    const product = await published(db);
    await packs.upload(db, op, v2(), { date, walks });
    await packs.publish(db, op, "tende-pergole", NEXT, { date, walks });
    const key = "priceRule:listino_tende_pergole/mq_tende";
    expect(await code(updates.createDraft(db, modeler, product.id, { "rule:nope": "pack" }))).toBe("invalid");
    expect(
      await code(updates.createDraft(db, modeler, product.id, { "attribute:larghezza": "mine", [key]: "mine" })),
    ).toBe("invalid");
    expect(await code(updates.createDraft(db, sales, product.id))).toBe("forbidden");
    await updates.createDraft(db, modeler, product.id, { [key]: "pack" });
    const d = await m.getDraft(db, modeler, product.id);
    expect(d.document.priceLists[0]!.rules.find((r) => r.id === "mq_tende")).not.toMatchObject({ amount: "1" });
  });

  it("undoing the pack's commands undoes the update", async () => {
    const db = await seeded();
    const product = await published(db, false);
    await packs.upload(db, op, v2(), { date, walks });
    await packs.publish(db, op, "tende-pergole", NEXT, { date, walks });
    const made = await updates.createDraft(db, modeler, product.id);
    expect(made.commands).toBe(2);
    await m.undo(db, modeler, product.id);
    expect(await updates.available(db, modeler, product.id)).toMatchObject({ blocked: "update_draft" });
    await m.undo(db, modeler, product.id);
    expect(await updates.available(db, modeler, product.id)).toMatchObject({ blocked: null, changes: 2 });
  });
});
