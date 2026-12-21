// Quotes (Fetta A step 8): an immutable snapshot that the engine can reproduce.
import { schema } from "@cpq-platform/db";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { brandService } from "../src/brand.ts";
import { configurationService as c, configurationCode } from "../src/configurations.ts";
import { quoteService as q, quoteStatus, quoteSummary } from "../src/quotes.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, ctx, modeler, owner, sales, setup } from "./harness.ts";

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
    expect(created.code).toBe("PR-2026-0001");

    const quote = await q.get(db, sales, created.id);
    expect(quote).toMatchObject({
      code: "PR-2026-0001",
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
    expect((await q.create(db, sales, { configurationId: cfg.id, date, issuer })).code).toBe("PR-2026-0002");
    expect((await q.list(db, sales)).map((r) => r.code)).toEqual(["PR-2026-0002", "PR-2026-0001"]);
  });

  it("freezes the issuer's brand with the quote, so a brand changed later never changes it (C38)", async () => {
    const db = await setup();
    const { v1 } = await publishedDoor(db);
    const cfg = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "Capannone Rossi", selections: { manto: "coibentato", larghezza: 4000 } },
    });
    await brandService.update(db, owner, { primary: "#2f6b4f", hidePlatformName: true });
    const first = await q.create(db, sales, { configurationId: cfg.id, date, issuer });
    await brandService.update(db, owner, { primary: "#1f3a5f", hidePlatformName: false });
    expect((await q.get(db, sales, first.id)).issuer).toEqual({
      ...issuer,
      brand: { primary: "#2f6b4f", logo: null, hidePlatformName: true },
    });

    // An organization that keeps its documents plain issues quotes without a brand.
    await brandService.update(db, owner, { documents: false });
    const plain = await q.create(db, sales, { configurationId: cfg.id, date, issuer });
    expect((await q.get(db, sales, plain.id)).issuer).toEqual(issuer);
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

  it("moves from draft to sent to accepted, by events the application role cannot change", async () => {
    const db = await setup();
    const { v1 } = await publishedDoor(db);
    const cfg = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "x", selections: { manto: "coibentato", larghezza: 4000 } },
    });
    const created = await q.create(db, sales, { configurationId: cfg.id, date, issuer });
    expect((await q.list(db, sales))[0]).toMatchObject({ status: "draft", positions: 1, sentAt: null });
    expect(await code(q.record(db, sales, created.id, "accepted"))).toBe("conflict");
    await q.record(db, sales, created.id, "sent");
    expect((await q.list(db, sales))[0]?.status).toBe("sent");
    await q.record(db, sales, created.id, "accepted");
    const [row] = await q.list(db, sales);
    expect(row?.status).toBe("accepted");
    expect(await code(q.record(db, sales, created.id, "declined"))).toBe("conflict");
    expect(await code(q.record(db, ctx("u-y", "sales", "org-b"), created.id, "sent"))).toBe("not_found");
    const { quoteEvents } = schema;
    await expect(db.update(quoteEvents).set({ kind: "declined" })).rejects.toThrow();
    await expect(db.delete(quoteEvents)).rejects.toThrow();
  });

  it("expires a sent quote nobody answered, and sums the list's figures", () => {
    const now = new Date("2026-12-20T10:00:00Z");
    const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);
    expect(quoteStatus([], now).status).toBe("draft");
    expect(quoteStatus([{ kind: "sent", at: daysAgo(31) }], now).status).toBe("expired");
    const sent = quoteStatus([{ kind: "sent", at: daysAgo(27) }], now);
    expect(sent.status).toBe("sent");
    const row = (status: string, extra: object = {}) =>
      ({
        status,
        gross: "100000",
        currency: "EUR",
        sentAt: null,
        expiresAt: null,
        expiredAt: null,
        updatedAt: now,
        ...extra,
      }) as never;
    const summary = quoteSummary(
      [
        row("sent", { sentAt: daysAgo(27), expiresAt: sent.expiresAt }),
        row("sent", { gross: "50000", sentAt: daysAgo(1), expiresAt: daysAgo(-29) }),
        row("accepted"),
        row("declined"),
        row("expired", { expiredAt: daysAgo(2) }),
        row("draft"),
      ],
      now,
    );
    expect(summary).toMatchObject({ open: 2, openTotal: "150000", expiringThisWeek: 1, sentThisMonth: 1 });
    expect(summary.acceptance).toBeCloseTo(1 / 3);
  });
});
