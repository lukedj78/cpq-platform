// REST API v1 (F6.1): products, validation, prices, configurations and quotes with an API key.
import { schema } from "@cpq-platform/db";
import { describe, expect, it } from "vitest";
import { apiService as api, pageLimit } from "../src/api.ts";
import { apiKeyService as keys } from "../src/api-keys.ts";
import { auditService } from "../src/audit.ts";
import { modelService as m } from "../src/models.ts";
import { webhookService } from "../src/webhooks.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, line, modeler, owner, setup } from "./harness.ts";

const now = new Date("2026-12-22T10:00:00Z");
const door = { product: "porta", selections: { larghezza: 3000, manto: "acciaio" } };

async function world(scopes = ["configure", "quotes:read", "quotes:write"]) {
  const db = await setup();
  await db.insert(schema.organization).values([
    { id: "org-a", name: "Valbrina Serramenti", slug: "valbrina", createdAt: new Date() },
    { id: "org-b", name: "Altra", slug: "altra", createdAt: new Date() },
  ]);
  const { product, v1 } = await publishedDoor(db);
  const { key } = await keys.create(db, owner, { name: "Gestionale", environment: "live", scopes });
  const who = await keys.authenticate(db, `Bearer ${key}`);
  return { db, product, v1, key, who };
}

describe("API v1", () => {
  it("lists only published products in use, a page at a time", async () => {
    const { db, who, v1 } = await world();
    // A second published product and a draft that was never published.
    const other = await m.createProduct(db, modeler, { configuratorId: await line(db), key: "basculante", name: "B" });
    await m.applyCommand(db, modeler, other.id, {
      type: "attribute.add",
      attribute: { id: "larghezza", type: "integer", min: 1, max: 10 },
    });
    await m.requestReview(db, modeler, other.id);
    await m.approve(db, owner, other.id);
    await m.publish(db, modeler, other.id);
    await m.createProduct(db, modeler, { configuratorId: await line(db), key: "bozza", name: "Bozza" });

    const first = await api.listProducts(db, who, { limit: "1" });
    expect(first.data.map((p) => p.key)).toEqual(["basculante"]);
    expect(first.has_more).toBe(true);
    const second = await api.listProducts(db, who, { limit: "1", cursor: first.next_cursor });
    expect(second).toMatchObject({ has_more: false, next_cursor: null });
    expect(second.data[0]).toMatchObject({
      key: "porta",
      version: { id: v1.id, number: 1, document_sha256: v1.documentSha256 },
    });
    expect(await code(api.listProducts(db, who, { limit: "500" }))).toBe("invalid");
    expect(await code(api.listProducts(db, who, { cursor: "nope" }))).toBe("invalid");
    expect(await code(api.getProduct(db, who, "bozza"))).toBe("not_found");
    expect((await api.getProduct(db, who, "porta")).model.attributes.map((a) => a.id)).toEqual(["larghezza", "manto"]);
    expect(pageLimit(null)).toBe(25);
  });

  it("validates and prices with the engine, saving nothing", async () => {
    const { db, who } = await world();
    const ok = await api.validate(db, who, door, now);
    expect(ok).toMatchObject({ status: "valid", date: "2026-12-22", missing: [], violations: [] });
    expect(ok.price).toMatchObject({ ok: true, currency: "EUR", net: "100000", vat: "22000", gross: "122000" });

    const tooWide = await api.validate(db, who, { ...door, selections: { larghezza: 7000, manto: "acciaio" } }, now);
    expect(tooWide.status).toBe("invalid");
    expect(tooWide.violations[0]).toMatchObject({ id: "acciaio_max", message: "Il manto in acciaio arriva a 6 m" });

    const missing = await api.price(db, who, { product: "porta", selections: { larghezza: 3000 } }, now);
    expect(missing.status).toBe("incomplete");

    for (const bad of [null, [], { selections: {} }, { ...door, date: "22/12/2026" }, { ...door, version: 0 }])
      expect(await code(api.validate(db, who, bad, now)), JSON.stringify(bad)).toBe("invalid");
    expect(await code(api.validate(db, who, { ...door, product: "nessuno" }, now))).toBe("not_found");
    expect(await code(api.validate(db, who, { ...door, version: 9 }, now))).toBe("not_found");
    expect((await api.listQuotes(db, who, {}, now)).data).toHaveLength(0);
  });

  it("saves a configuration and issues a quote from it, with audit entries on the api channel and a webhook", async () => {
    const { db, who } = await world();
    await webhookService.create(db, owner, { url: "https://erp.example.com/hooks", events: ["quote.created"] });
    const cfg = await api.saveConfiguration(db, who, { ...door, name: "Capannone Rossi" }, now);
    expect(cfg).toMatchObject({
      name: "Capannone Rossi",
      status: "valid",
      price: { gross: "122000", currency: "EUR" },
    });
    expect(cfg.code).toMatch(/^CFG-/);

    const quote = await api.createQuote(db, who, { configuration_id: cfg.id }, now);
    expect(quote).toMatchObject({
      status: "draft",
      configuration: { id: cfg.id, code: cfg.code },
      issuer: { name: "Gestionale" },
      total: { gross: "122000", currency: "EUR" },
      price_date: "2026-12-22",
    });
    expect((await api.getQuote(db, who, quote.id, now)).code).toBe(quote.code);

    const sent = await api.recordQuoteEvent(db, who, quote.id, { kind: "sent" }, now);
    expect(sent.status).toBe("sent");
    const accepted = await api.recordQuoteEvent(db, who, quote.id, { kind: "accepted" }, now);
    expect(accepted.status).toBe("accepted");
    expect(accepted.events.map((e) => e.kind)).toEqual(["sent", "accepted"]);
    expect(await code(api.recordQuoteEvent(db, who, quote.id, { kind: "accepted" }, now))).toBe("conflict");
    expect(await code(api.recordQuoteEvent(db, who, quote.id, { kind: "paid" }, now))).toBe("invalid");

    const list = await api.listQuotes(db, who, { status: "accepted" }, now);
    expect(list.data).toEqual([expect.objectContaining({ id: quote.id, status: "accepted" })]);
    expect((await api.listQuotes(db, who, { status: "draft" }, now)).data).toHaveLength(0);

    const mine = (await auditService.list(db, owner, { actorId: who.keyId })).rows;
    expect(mine.map((e) => e.channel)).toEqual(mine.map(() => "api"));
    expect(mine.map((e) => e.action)).toEqual(
      expect.arrayContaining(["configuration.saved", "quote.created", "quote.status"]),
    );
    const { deliveries } = await webhookService.list(db, owner);
    expect(deliveries.map((d) => d.eventType)).toContain("quote.created");
  });

  it("keeps each key in its organization and within its scopes", async () => {
    const { db, who } = await world(["configure"]);
    expect(await code(api.listQuotes(db, who, {}, now))).toBe("forbidden");
    expect(await code(api.createQuote(db, who, { configuration_id: "x" }, now))).toBe("forbidden");
    const cfg = await api.saveConfiguration(db, who, { ...door, name: "A" }, now);
    const otherOrg = { ...who, organizationId: "org-b" };
    expect(await code(api.getConfiguration(db, otherOrg, cfg.id))).toBe("not_found");
    expect(await code(api.getProduct(db, otherOrg, "porta"))).toBe("not_found");
    expect(await code(keys.authenticate(db, "Bearer nope"))).toBe("forbidden");
  });
});
