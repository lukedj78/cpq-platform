// Quote positions (ADR 0021, board G13): a draft gathers frozen configurations; once sent, nothing changes.
import { schema, withTenant } from "@cpq-platform/db";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { configurationService as c } from "../src/configurations.ts";
import { dataTableService as dt } from "../src/data-tables.ts";
import { quoteService as q } from "../src/quotes.ts";
import { publishedDoor } from "./fixtures.ts";
import { modeler, sales, setup } from "./harness.ts";

const date = "2026-12-19";
const issuer = { name: "Aurora Tende e Pergole" };

describe("quote positions", () => {
  it("adds, counts and sums positions while the quote is a draft", async () => {
    const db = await setup();
    const { v1 } = await publishedDoor(db);
    const save = (name: string, larghezza: number) =>
      c.save(db, sales, { versionId: v1.id, date, input: { name, selections: { manto: "coibentato", larghezza } } });
    const first = await save("Capannone Rossi", 4000);
    const second = await save("Magazzino", 4000);
    const quote = await q.create(db, sales, { configurationId: first.id, date, issuer });

    const one = await q.editor(db, sales, quote.id);
    expect(one.positions.map((p) => [p.number, p.quantity, p.gross])).toEqual([[1, 1, "122000"]]);

    const added = await q.addPosition(db, sales, quote.id, { configurationId: second.id, quantity: 3 });
    expect(added.number).toBe(2);
    let view = await q.editor(db, sales, quote.id);
    expect(view.positions.map((p) => [p.number, p.quantity, p.amount])).toEqual([
      [1, 1, "122000"],
      [2, 3, "366000"],
    ]);
    expect(view.totals.gross).toBe("488000");
    expect((await q.list(db, sales))[0]).toMatchObject({ positions: 2, gross: "488000" });

    await q.setQuantity(db, sales, added.id, 2);
    view = await q.editor(db, sales, quote.id);
    expect(view.totals.gross).toBe("366000");

    // Position 1 is the quote itself.
    await expect(q.removePosition(db, sales, view.positions[0]?.id ?? "")).rejects.toThrow(/first position/);
    await q.removePosition(db, sales, added.id);
    expect((await q.editor(db, sales, quote.id)).positions).toHaveLength(1);
  });

  it("freezes the positions once the quote is sent", async () => {
    const db = await setup();
    const { v1 } = await publishedDoor(db);
    const cfg = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "Capannone Rossi", selections: { manto: "coibentato", larghezza: 4000 } },
    });
    const quote = await q.create(db, sales, { configurationId: cfg.id, date, issuer });
    const added = await q.addPosition(db, sales, quote.id, { configurationId: cfg.id });
    await q.record(db, sales, quote.id, "sent");
    await expect(q.addPosition(db, sales, quote.id, { configurationId: cfg.id })).rejects.toThrow(/sent/);
    await expect(q.setQuantity(db, sales, added.id, 4)).rejects.toThrow(/sent/);
    await expect(q.removePosition(db, sales, added.id)).rejects.toThrow(/sent/);
    await expect(q.addPosition(db, sales, quote.id, { configurationId: cfg.id, quantity: 0 })).rejects.toThrow(
      /quantity/,
    );
    // The database holds the same line without the service: a sent quote's positions neither change nor leave.
    const { quotePositions } = schema;
    await withTenant(db, { organizationId: sales.organizationId }, async (tx) => {
      const changed = await tx
        .update(quotePositions)
        .set({ quantity: 7 })
        .where(eq(quotePositions.id, added.id))
        .returning();
      const removed = await tx.delete(quotePositions).where(eq(quotePositions.id, added.id)).returning();
      expect([changed.length, removed.length]).toEqual([0, 0]);
    });
  });

  it("adds extra items with the first position's VAT, and keeps them once sent", async () => {
    const db = await setup();
    const { v1 } = await publishedDoor(db);
    const cfg = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "Capannone Rossi", selections: { manto: "coibentato", larghezza: 4000 } },
    });
    const quote = await q.create(db, sales, { configurationId: cfg.id, date, issuer });
    const before = await q.editor(db, sales, quote.id);
    const transport = await q.addExtra(db, sales, quote.id, { label: "Trasporto · zona B", amount: "18000" });
    await q.addExtra(db, sales, quote.id, { label: "Montaggio in quota", amount: "45000", quantity: 2 });
    await expect(q.addExtra(db, sales, quote.id, { label: "Niente", amount: "18,00" })).rejects.toThrow(/minor/);

    const view = await q.editor(db, sales, quote.id);
    expect(view.extras.map((e) => [e.number, e.label, e.net])).toEqual([
      [1, "Trasporto · zona B", "18000"],
      [2, "Montaggio in quota", "90000"],
    ]);
    const vatRate = view.extras[0]?.vatBasisPoints ?? 0;
    expect(BigInt(view.extras[0]?.vat ?? "0")).toBe((18000n * BigInt(vatRate) + 5000n) / 10000n);
    expect(view.totals.extras).toBe("108000");
    expect(BigInt(view.totals.net)).toBe(BigInt(before.totals.net) + 108000n);
    expect((await q.list(db, sales))[0]?.gross).toBe(view.totals.gross);
    expect((await q.get(db, sales, quote.id)).totals.gross).toBe(view.totals.gross);

    await q.removeExtra(db, sales, transport.id);
    expect((await q.editor(db, sales, quote.id)).extras).toHaveLength(1);
    await q.record(db, sales, quote.id, "sent");
    await expect(q.addExtra(db, sales, quote.id, { label: "Tardi", amount: "100" })).rejects.toThrow(/sent/);
  });

  it("adds a row of a data table as an extra item, its amount frozen (F5.2.5)", async () => {
    const db = await setup();
    const { v1 } = await publishedDoor(db);
    const cfg = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "Capannone Rossi", selections: { manto: "coibentato", larghezza: 4000 } },
    });
    const quote = await q.create(db, sales, { configurationId: cfg.id, date, issuer });
    const zones = {
      label: "Trasporto",
      columns: [
        { id: "zona", label: "Zona", type: "text" as const, key: "exact" as const },
        { id: "regioni", label: "Regioni", type: "text" as const },
        { id: "prezzo", label: "Prezzo", type: "amount" as const },
      ],
      rows: [
        ["Zona A", "Lombardia", 120],
        ["Zona B", "Piemonte, Liguria", 180.5],
      ],
    };
    const { id } = await dt.create(db, modeler, { name: "zone_consegna", ...zones });
    await q.addExtraFromTable(db, sales, quote.id, {
      tableId: id,
      key: ["Zona B"],
      detail: "da tabella zone_consegna",
    });
    await expect(q.addExtraFromTable(db, sales, quote.id, { tableId: id, key: ["Zona Z"] })).rejects.toThrow(/row/);
    // The table changes later; the quote keeps the amount it was given.
    await dt.save(db, modeler, id, { ...zones, rows: [["Zona B", "Piemonte, Liguria", 999]] });
    const view = await q.editor(db, sales, quote.id);
    expect(view.extras.map((e) => [e.label, e.detail, e.net])).toEqual([
      ["Trasporto · Zona B · Piemonte, Liguria", "da tabella zone_consegna", "18050"],
    ]);
  });

  it("reads a quote issued without positions as its own position 1, and writes it before a change", async () => {
    const db = await setup();
    const { v1 } = await publishedDoor(db);
    const cfg = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "Capannone Rossi", selections: { manto: "coibentato", larghezza: 4000 } },
    });
    const made = await q.create(db, sales, { configurationId: cfg.id, date, issuer });
    // As code older than ADR 0021 issues it: the quote row alone.
    const { quotes, quotePositions } = schema;
    const old = await withTenant(db, { organizationId: sales.organizationId }, async (tx) => {
      const [row] = await tx.select().from(quotes).where(eq(quotes.id, made.id));
      if (!row) throw new Error("no quote");
      const { id: _id, createdAt: _at, ...rest } = row;
      const [copy] = await tx
        .insert(quotes)
        .values({ ...rest, number: 99 })
        .returning();
      return copy;
    });
    if (!old) throw new Error("no copy");
    const read = await q.editor(db, sales, old.id);
    expect(read.positions.map((p) => [p.number, p.quantity, p.gross])).toEqual([[1, 1, "122000"]]);
    expect((await q.get(db, sales, old.id)).totals.gross).toBe("122000");
    expect((await q.list(db, sales)).find((r) => r.id === old.id)).toMatchObject({ positions: 1, gross: "122000" });

    await q.addPosition(db, sales, old.id, { configurationId: cfg.id, quantity: 2 });
    const rows = await withTenant(db, { organizationId: sales.organizationId }, (tx) =>
      tx.select().from(quotePositions).where(eq(quotePositions.quoteId, old.id)),
    );
    expect(rows.map((r) => r.number).sort()).toEqual([1, 2]);
    expect((await q.editor(db, sales, old.id)).totals.gross).toBe("366000");
  });
});
