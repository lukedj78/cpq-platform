// Organization price lists (ADR 0020, D30, D31): published versions the engine applies; a quote keeps its version.
import { schema, withTenant } from "@cpq-platform/db";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { configurationService as c } from "../src/configurations.ts";
import { customerService as k } from "../src/customers.ts";
import { composeBasisPoints, type PriceListInput, priceListService as pl } from "../src/price-lists.ts";
import { quoteService as q } from "../src/quotes.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, ctx, modeler, sales, setup } from "./harness.ts";

const date = "2026-12-19";
const terms = (over: Partial<PriceListInput> = {}): PriceListInput => ({
  name: "Rivenditori 2027",
  basisPoints: -3500,
  currency: "EUR",
  rounding: "halfUp",
  vatBasisPoints: 2200,
  audience: "assigned",
  ...over,
});

describe("price lists", () => {
  it("composes the percentages of a list and the one it starts from", () => {
    expect(composeBasisPoints(-3500, 0)).toBe(-3500);
    expect(composeBasisPoints(-3500, 1000)).toBe(-2850);
  });

  it("prices a customer's quote with their list, and keeps the version it was issued with", async () => {
    const db = await setup();
    const { v1 } = await publishedDoor(db);
    const list = await pl.create(db, modeler, { name: "Rivenditori 2027" });
    expect((await pl.list(db, modeler, date))[0]?.status).toBe("draft");
    await pl.save(db, modeler, list.id, terms());
    const bianchi = await k.create(db, sales, { kind: "company", name: "Bianchi", priceListId: list.id });
    const rossi = await k.create(db, sales, { kind: "person", name: "Rossi" });

    const quoteFor = async (customerId: string) => {
      const cfg = await c.save(db, sales, {
        versionId: v1.id,
        date,
        input: { name: "Capannone", selections: { manto: "coibentato", larghezza: 4000 } },
      });
      await withTenant(db, { organizationId: "org-a" }, (tx) =>
        tx.update(schema.configurations).set({ customerId }).where(eq(schema.configurations.id, cfg.id)),
      );
      return q.get(db, sales, (await q.create(db, sales, { configurationId: cfg.id, date, issuer: { name: "A" } })).id);
    };
    const theirs = await quoteFor(bianchi.id);
    const plain = await quoteFor(rossi.id);
    expect(theirs.breakdown.lines.at(-1)).toMatchObject({ label: "Rivenditori 2027" });
    expect(BigInt(theirs.breakdown.net)).toBeLessThan(BigInt(plain.breakdown.net));
    expect(theirs.reproducible).toBe(true);

    // A new version of the list changes the next quotes, never the one issued.
    await pl.save(db, modeler, list.id, terms({ basisPoints: -1000 }));
    const again = await q.get(db, sales, theirs.id);
    expect(again.reproducible).toBe(true);
    expect(again.breakdown).toEqual(theirs.breakdown);
    expect((await pl.list(db, modeler, date))[0]).toMatchObject({ version: 2, customers: 1, status: "active" });
  });

  it("prices a configuration made for a customer as the configurator shows it", async () => {
    const db = await setup();
    const { v1 } = await publishedDoor(db);
    const list = await pl.create(db, modeler, { name: "Rivenditori 2027" });
    await pl.save(db, modeler, list.id, terms());
    const bianchi = await k.create(db, sales, { kind: "company", name: "Bianchi", priceListId: list.id });
    const input = { name: "Bianchi", selections: { manto: "coibentato", larghezza: 4000 } };
    const own = await c.save(db, sales, { versionId: v1.id, date, input });
    const theirs = await c.save(db, sales, { versionId: v1.id, date, input, customerId: bianchi.id });
    expect(theirs.customerId).toBe(bianchi.id);
    expect(BigInt(theirs.gross ?? 0)).toBeLessThan(BigInt(own.gross ?? 0));
    expect(await pl.forConfigurator(db, sales, { date })).toBeNull();
    expect(await pl.forConfigurator(db, sales, { date, customerId: bianchi.id })).toMatchObject({ id: list.id });
    expect(await pl.forConfigurator(db, sales, { date, configurationId: theirs.id })).toMatchObject({ id: list.id });
    expect(await code(c.save(db, sales, { versionId: v1.id, date, input, customerId: "nobody" }))).toBe("not_found");
  });

  it("checks the terms, keeps lists to their organization and to the modelers", async () => {
    const db = await setup();
    const list = await pl.create(db, modeler, { name: "Export CH" });
    expect(await code(pl.save(db, modeler, list.id, terms({ name: "Export CH", currency: "CHF" })))).toBe("invalid");
    expect(
      await code(
        pl.save(
          db,
          modeler,
          list.id,
          terms({ name: "Export CH", currency: "CHF", rate: { numerator: 94, denominator: 100 } }),
        ),
      ),
    ).toBe("ok");
    expect(
      await code(
        pl.save(db, modeler, list.id, terms({ name: "Export CH", validFrom: "2027-02-01", validTo: "2027-01-01" })),
      ),
    ).toBe("invalid");
    expect(await code(pl.create(db, modeler, { name: "Export CH" }))).toBe("conflict");
    expect(await code(pl.create(db, sales, { name: "Altro" }))).toBe("forbidden");
    const other = ctx("u-other", "owner", "org-b");
    expect(await pl.list(db, other, date)).toEqual([]);
    expect(await code(k.create(db, other, { kind: "person", name: "X", priceListId: list.id }))).toBe("invalid");
  });

  it("deletes a draft, never a list that was published, not even past the service", async () => {
    const db = await setup();
    const draft = await pl.create(db, modeler, { name: "Per sbaglio" });
    const kept = await pl.create(db, modeler, { name: "Rivenditori 2027" });
    await pl.save(db, modeler, kept.id, terms());
    expect(await code(pl.deleteDraft(db, sales, draft.id))).toBe("forbidden");
    expect(await code(pl.deleteDraft(db, ctx("u-y", "modeler", "org-b"), draft.id))).toBe("not_found");
    // The database's own rule: another organization's delete finds nothing, even past the service.
    await withTenant(db, { organizationId: "org-b" }, (tx) =>
      tx.delete(schema.priceLists).where(eq(schema.priceLists.id, draft.id)),
    );
    expect((await pl.list(db, modeler, date)).map((r) => r.name)).toContain("Per sbaglio");
    await pl.deleteDraft(db, modeler, draft.id);
    expect(await code(pl.deleteDraft(db, modeler, kept.id))).toBe("conflict");
    // And the policy hides a published list from a delete.
    await withTenant(db, { organizationId: "org-a" }, (tx) =>
      tx.delete(schema.priceLists).where(eq(schema.priceLists.id, kept.id)),
    );
    expect((await pl.list(db, modeler, date)).map((r) => r.name)).toEqual(["Rivenditori 2027"]);
  });
});
