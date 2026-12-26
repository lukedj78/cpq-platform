// The configurator widget on the customer's site (F6.8): public load and request, settings.
import { schema } from "@cpq-platform/db";
import { compile, priceWithOrgList } from "@cpq-platform/engine";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { configurationService as c, configurationCode } from "../src/configurations.ts";
import { customerService as k } from "../src/customers.ts";
import { modelService as m } from "../src/models.ts";
import { priceListService as pl } from "../src/price-lists.ts";
import {
  forBrowser,
  normalizeDomain,
  parseContact,
  REQUESTS_PER_ADDRESS,
  REQUESTS_PER_HOUR,
  REQUESTS_PER_ORGANIZATION,
  widgetService as w,
} from "../src/widget.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, ctx, line, modeler, owner, sales, setup } from "./harness.ts";

const date = "2026-12-20";
const contact = { name: "Luca Marini", email: "l.marini@esempio.it", phone: "333 000 1122", consent: true };

async function withWidget(showPrice = true) {
  const db = await setup();
  await db.insert(schema.organization).values([
    { id: "org-a", name: "Valbrina Serramenti", slug: "valbrina", createdAt: new Date() },
    { id: "org-b", name: "Altra", slug: "altra", createdAt: new Date() },
  ]);
  const { product, v1 } = await publishedDoor(db);
  await w.saveSettings(db, owner, {
    enabled: true,
    showPrice,
    productIds: [product.id],
    allowedDomains: ["https://www.Valbrina.example/", "valbrina.example"],
  });
  return { db, product, v1 };
}

const at = { organizationSlug: "valbrina", productKey: "porta" };
const loadAt = { ...at, date };

describe("widget", () => {
  it("a window from a pack with parts comes with its part library, so the site draws it in 3D (F3.10.6)", async () => {
    const { db } = await withWidget();
    const door = await w.load(db, loadAt);
    // A product built by hand has no parts to draw with.
    expect(door.library).toBeNull();
    const window = await m.createFromPack(db, modeler, {
      configuratorId: await line(db),
      packId: "serramenti/finestra",
    });
    await m.requestReview(db, modeler, window.id);
    await m.approve(db, owner, window.id);
    await m.publish(db, modeler, window.id);
    const settings = await w.getSettings(db, owner);
    await w.saveSettings(db, owner, { ...settings, productIds: [...settings.productIds, window.id] });
    const loaded = await w.load(db, { ...loadAt, productKey: "finestra" });
    expect(Object.keys(loaded.library?.parts ?? {}).length).toBeGreaterThan(0);
  });

  it("loads only an enabled product of the organization, on its latest published version", async () => {
    const { db, product, v1 } = await withWidget();
    const loaded = await w.load(db, loadAt);
    expect(loaded).toMatchObject({
      organizationId: "org-a",
      productId: product.id,
      versionId: v1.id,
      showPrice: true,
      allowedDomains: ["www.valbrina.example", "valbrina.example"],
    });

    const reason = (p: Promise<unknown>) =>
      p.then(
        () => "ok",
        (e) => (e as { details?: { reason?: string } }).details?.reason,
      );
    expect(await reason(w.load(db, { ...loadAt, organizationSlug: "nessuna" }))).toBe("organization");
    expect(await reason(w.load(db, { ...loadAt, organizationSlug: "altra" }))).toBe("disabled");
    expect(await reason(w.load(db, { ...loadAt, productKey: "altro" }))).toBe("product");

    const draftOnly = await m.createProduct(db, modeler, {
      configuratorId: product.configuratorId,
      key: "bozza",
      name: "B",
    });
    await w.saveSettings(db, owner, {
      enabled: true,
      showPrice: true,
      productIds: [product.id, draftOnly.id],
      allowedDomains: [],
    });
    expect(await reason(w.load(db, { ...loadAt, productKey: "bozza" }))).toBe("not_published");
  });

  it("shows and saves the price with the organization's list for everyone, and names the customer", async () => {
    const { db, v1 } = await withWidget();
    const plain = await w.load(db, loadAt);
    expect(plain.orgPriceList).toBeNull();
    const terms = {
      basisPoints: -1000,
      currency: "EUR",
      rounding: "halfUp",
      vatBasisPoints: 2200,
      audience: "everyone",
    } as const;
    const everyone = await pl.create(db, modeler, { name: "Autunno" });
    await pl.save(db, modeler, everyone.id, { ...terms, name: "Autunno" });
    const resellers = await pl.create(db, modeler, { name: "Rivenditori" });
    await pl.save(db, modeler, resellers.id, {
      ...terms,
      name: "Rivenditori",
      basisPoints: -3500,
      audience: "assigned",
    });

    const loaded = await w.load(db, loadAt);
    expect(loaded.orgPriceList).toMatchObject({ id: everyone.id, basisPoints: -1000 });
    const selections = { manto: "coibentato", larghezza: 4000 };
    const shown = priceWithOrgList(
      compile(loaded.document.model),
      loaded.document.priceLists,
      selections,
      { date },
      loaded.orgPriceList,
    );
    const send = () => w.submit(db, { ...at, versionId: v1.id, selections, contact, locale: "it", date });
    const sent = await send();
    expect(shown.ok && shown.gross).toBe(sent.gross);

    // The same person twice is one customer (G6), and the seller's configurator keeps to that customer's list.
    await send();
    const customers = await k.list(db, sales);
    expect(customers.map((x) => x.email)).toEqual([contact.email]);
    const [cfg] = await c.list(db, sales);
    const priced = { date, configurationId: cfg?.id };
    expect(await pl.forConfigurator(db, sales, priced)).toMatchObject({ id: everyone.id });
    await k.update(db, sales, customers[0]?.id ?? "", {
      kind: "person",
      name: "Luca Marini",
      priceListId: resellers.id,
    });
    expect(await pl.forConfigurator(db, sales, priced)).toMatchObject({ id: resellers.id });

    const { db: hidden } = await withWidget(false);
    const list = await pl.create(hidden, modeler, { name: "Autunno" });
    await pl.save(hidden, modeler, list.id, { ...terms, name: "Autunno" });
    expect((await w.load(hidden, loadAt)).orgPriceList).toBeNull();
  });

  it("sends the browser no price list when the price is hidden, else only today's public ones", async () => {
    const { db } = await withWidget();
    const shown = await w.load(db, loadAt);
    expect(shown.document.priceLists.map((l) => l.id)).toEqual(["listino"]);

    const { db: hiddenDb } = await withWidget(false);
    const hidden = await w.load(hiddenDb, loadAt);
    expect(hidden.document.priceLists).toEqual([]);
    expect(hidden.document.model.id).toBe("porta");

    const [base] = shown.document.priceLists;
    if (!base) throw new Error("no public list");
    const doc = {
      ...shown.document,
      priceLists: [
        base,
        { ...base, id: "cliente", customerId: "cust-1" },
        { ...base, id: "scaduto", validTo: "2026-12-19" },
        { ...base, id: "futuro", validFrom: "2026-12-21" },
        { ...base, id: "oggi", validFrom: "2026-12-20", validTo: "2026-12-20" },
        { ...base, id: "altro", productId: "altro" },
      ],
    };
    expect(forBrowser(doc, true, date).priceLists.map((l) => l.id)).toEqual(["listino", "oggi"]);
    expect(forBrowser(doc, false, date).priceLists).toEqual([]);
  });

  it("saves a request with a widget configuration priced by the server", async () => {
    const { db, v1 } = await withWidget();
    const sent = await w.submit(db, {
      ...at,
      versionId: v1.id,
      selections: { manto: "coibentato", larghezza: 4000 },
      contact,
      locale: "it",
      date,
    });
    expect(sent).toMatchObject({ organizationName: "Valbrina Serramenti", gross: "122000", currency: "EUR" });
    expect(sent.code).toMatch(/^CFG-\d{4}-[0-9A-Z]{3}$/);

    const [cfg] = await c.list(db, sales);
    expect(cfg).toMatchObject({ code: sent.code, source: "widget", status: "valid", gross: "122000" });

    // The team's numbering goes on after the widget's.
    const team = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "In negozio", selections: { manto: "acciaio", larghezza: 3000 } },
    });
    expect(team.number).toBe(2);
  });

  it("hides the price where the organization does not show it", async () => {
    const { db, v1 } = await withWidget(false);
    const sent = await w.submit(db, {
      ...at,
      versionId: v1.id,
      selections: { manto: "coibentato", larghezza: 4000 },
      contact,
      locale: "en",
      date,
    });
    expect(sent).toMatchObject({ gross: null, currency: null });
  });

  it("refuses invalid configurations, stale versions and incomplete forms", async () => {
    const { db, v1 } = await withWidget();
    const base = { ...at, versionId: v1.id, contact, locale: "it", date };
    expect(await code(w.submit(db, { ...base, selections: { manto: "acciaio", larghezza: 7000 } }))).toBe("invalid");
    expect(await code(w.submit(db, { ...base, versionId: "old", selections: { manto: "acciaio" } }))).toBe("conflict");
    expect(await code(w.submit(db, { ...base, selections: {}, contact: { ...contact, consent: false } }))).toBe(
      "invalid",
    );
    expect(await c.list(db, sales)).toEqual([]);
  });

  it("stops the same address after a few requests an hour", async () => {
    const { db, v1 } = await withWidget();
    const base = { ...at, versionId: v1.id, contact, locale: "it", date, selections: { manto: "acciaio" } };
    for (let i = 0; i < REQUESTS_PER_HOUR; i++) expect(await code(w.submit(db, base))).toBe("ok");
    expect(await code(w.submit(db, base))).toBe("forbidden");
    // Capital letters don't make it another person.
    const shouted = { ...contact, email: contact.email.toUpperCase() };
    expect(await code(w.submit(db, { ...base, contact: shouted }))).toBe("forbidden");
    expect(await code(w.submit(db, { ...base, contact: { ...contact, email: "altro@esempio.it" } }))).toBe("ok");
  });

  it("stops an internet address, then the organization, whatever the email (F6.8.15)", async () => {
    const { db, v1 } = await withWidget();
    let n = 0;
    const send = (address: string | null, selections: object = { manto: "acciaio" }) =>
      w
        .submit(db, {
          ...at,
          versionId: v1.id,
          selections,
          contact: { ...contact, email: `p${n++}@esempio.it` },
          locale: "it",
          date,
          address,
        })
        .then(
          () => "ok",
          (e) => (e as { details?: { limit?: string; field?: string } }).details?.limit ?? "invalid",
        );
    // Refused for another reason: not counted.
    expect(await send("203.0.113.7", { manto: "acciaio", larghezza: 7000 })).toBe("invalid");
    for (let i = 0; i < REQUESTS_PER_ADDRESS; i++) expect(await send("203.0.113.7")).toBe("ok");
    expect(await send("203.0.113.7")).toBe("address");
    // The organization's hour, one short of full.
    const all = eq(schema.rateLimit.key, "widget|org-a");
    expect((await db.select().from(schema.rateLimit).where(all))[0]?.count).toBe(REQUESTS_PER_ADDRESS);
    await db
      .update(schema.rateLimit)
      .set({ count: REQUESTS_PER_ORGANIZATION - 1 })
      .where(all);
    expect(await send("198.51.100.4")).toBe("ok");
    expect(await send("198.51.100.5")).toBe("organization");
  });

  it("lets only owners and admins manage the settings, per tenant", async () => {
    const { db, product } = await withWidget();
    expect(await code(w.getSettings(db, sales))).toBe("forbidden");
    expect(await code(w.getSettings(db, modeler))).toBe("forbidden");
    expect((await w.getSettings(db, owner)).productIds).toEqual([product.id]);
    expect(await w.getSettings(db, ctx("u-b", "owner", "org-b"))).toEqual({
      enabled: false,
      showPrice: false,
      productIds: [],
      allowedDomains: [],
    });
    expect(
      await code(
        w.saveSettings(db, ctx("u-b", "owner", "org-b"), {
          enabled: true,
          showPrice: false,
          productIds: [product.id],
          allowedDomains: [],
        }),
      ),
    ).toBe("invalid");
  });
});

describe("widget frames", () => {
  it("lists the allowed sites as frame ancestors, none when the widget is off", async () => {
    const { db, product } = await withWidget();
    expect(await w.frameAncestors(db, "valbrina")).toEqual([
      "https://www.valbrina.example",
      "https://valbrina.example",
    ]);
    await w.saveSettings(db, owner, {
      enabled: true,
      showPrice: true,
      productIds: [product.id],
      allowedDomains: ["localhost:4000"],
    });
    expect(await w.frameAncestors(db, "valbrina")).toEqual(["http://localhost:4000"]);
    expect(await w.frameAncestors(db, "altra")).toEqual([]);
    expect(await w.frameAncestors(db, "nessuna")).toEqual([]);
  });
});

describe("widget input", () => {
  it("normalizes domains and refuses what is not one", () => {
    expect(normalizeDomain(" HTTPS://Shop.Example.com/path?q=1 ")).toBe("shop.example.com");
    expect(normalizeDomain("localhost:4000")).toBe("localhost:4000");
    expect(() => normalizeDomain("not a domain")).toThrow();
    expect(() => normalizeDomain("*.example.com")).toThrow();
  });

  it("a code gives back the choices made in this widget, and nothing about the person (H7)", async () => {
    const { db, v1 } = await withWidget();
    const selections = { manto: "acciaio" };
    const sent = await w.submit(db, { ...at, versionId: v1.id, selections, contact, locale: "it", date });
    // As people type it: lower case, a space for a dash.
    expect(await w.resume(db, { ...at, code: sent.code.toLowerCase().replace("-", " ") })).toEqual(selections);
    // Not in another organization's widget, nor for a code nobody has.
    expect(await code(w.resume(db, { ...at, organizationSlug: "altra", code: sent.code }))).toBe("not_found");
    expect(await code(w.resume(db, { ...at, code: "CFG-2412-ZZZ" }))).toBe("not_found");
    expect(await code(w.resume(db, { ...at, code: "ciao" }))).toBe("not_found");
    // What the team saved in the app is not the site's to open.
    const own = await c.save(db, sales, { versionId: v1.id, input: { name: "Interna", selections }, date });
    expect(await code(w.resume(db, { ...at, code: configurationCode(own.number, own.createdAt) }))).toBe("not_found");
  });

  it("requires name, a valid email and consent", () => {
    expect(parseContact({ ...contact, message: "  " })).toMatchObject({ name: "Luca Marini", message: null });
    expect(() => parseContact({ ...contact, email: "l.marini@" })).toThrow(/email/);
    expect(() => parseContact({ ...contact, name: " " })).toThrow(/name/);
    expect(() => parseContact({ ...contact, consent: "yes" })).toThrow(/consent/);
  });
});
