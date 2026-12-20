// Quotes (Fetta A step 8): an immutable snapshot that the engine can reproduce.
import { schema } from "@cpq-platform/db";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { configurationService as c, configurationCode } from "../src/configurations.ts";
import { quoteService as q } from "../src/quotes.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, ctx, modeler, sales, setup } from "./harness.ts";

const date = "2026-12-19";
const issuer = { name: "Aurora Tende e Pergole" };

describe("quotes", () => {
  it("freezes a valid configuration and proves it reproducible", async () => {
    const db = await setup();
    const { v1 } = await publishedDoor(db);
    const cfg = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "Capannone Rossi", selections: { manto: "coibentato", larghezza: 4000 } },
    });
    const created = await q.create(db, sales, { configurationId: cfg.id, date, issuer });
    expect(created.code).toBe("PRV-0001");

    const quote = await q.get(db, sales, created.id);
    expect(quote).toMatchObject({
      code: "PRV-0001",
      configurationCode: configurationCode(1, cfg.createdAt),
      title: "Capannone Rossi",
      issuer,
      versionNumber: 1,
      priceDate: date,
      reproducible: true,
    });
    expect(quote.breakdown.gross).toBe("122000");
    expect(quote.evaluation.status).toBe("valid");

    // Editing the configuration later does not touch the quote.
    await c.save(db, sales, {
      versionId: v1.id,
      date,
      configurationId: cfg.id,
      input: { name: "Capannone Rossi", selections: { manto: "acciaio", larghezza: 5000 } },
    });
    const again = await q.get(db, sales, created.id);
    expect(again.selections).toEqual({ manto: "coibentato", larghezza: 4000 });
    expect(again.reproducible).toBe(true);
    expect((await q.create(db, sales, { configurationId: cfg.id, date, issuer })).code).toBe("PRV-0002");
    expect((await q.list(db, sales)).map((r) => r.code)).toEqual(["PRV-0002", "PRV-0001"]);
  });

  it("refuses incomplete or invalid configurations, other tenants and other roles", async () => {
    const db = await setup();
    const { v1 } = await publishedDoor(db);
    const incomplete = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "Solo larghezza", selections: { larghezza: 4000 } },
    });
    const invalid = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "Troppo larga", selections: { manto: "acciaio", larghezza: 7000 } },
    });
    expect(await code(q.create(db, sales, { configurationId: incomplete.id, date, issuer }))).toBe("invalid");
    expect(await code(q.create(db, sales, { configurationId: invalid.id, date, issuer }))).toBe("invalid");
    expect(await code(q.create(db, modeler, { configurationId: invalid.id, date, issuer }))).toBe("forbidden");

    const ok = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "Va bene", selections: { manto: "acciaio", larghezza: 5000 } },
    });
    const created = await q.create(db, sales, { configurationId: ok.id, date, issuer });
    const other = ctx("u-y", "sales", "org-b");
    expect(await code(q.get(db, other, created.id))).toBe("not_found");
    expect(await code(q.create(db, other, { configurationId: ok.id, date, issuer }))).toBe("not_found");
  });

  it("the application role cannot change or delete a quote", async () => {
    const db = await setup();
    const { v1 } = await publishedDoor(db);
    const cfg = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "x", selections: { manto: "coibentato", larghezza: 4000 } },
    });
    const created = await q.create(db, sales, { configurationId: cfg.id, date, issuer });
    const { quotes } = schema;
    await expect(db.update(quotes).set({ gross: "1" }).where(eq(quotes.id, created.id))).rejects.toThrow();
    await expect(db.delete(quotes).where(eq(quotes.id, created.id))).rejects.toThrow();
  });
});
