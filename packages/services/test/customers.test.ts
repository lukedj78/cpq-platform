// Customers (F5.3.1, boards G6, G7, G17): added and edited by whoever quotes, with the quotes issued to them.
import { schema, withTenant } from "@cpq-platform/db";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { configurationService as c } from "../src/configurations.ts";
import { CustomerInputError, customerService as k, validTaxCode, validVat } from "../src/customers.ts";
import { quoteService as q } from "../src/quotes.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, ctx, modeler, sales, setup } from "./harness.ts";

const date = "2026-12-19";
const bianchi = {
  kind: "company" as const,
  name: " Bianchi Costruzioni ",
  vatNumber: "IT 01987650163",
  email: "ufficio@bianchicostruzioni.it",
  phone: "035 123 4567",
  postalCode: "24121",
  sector: "",
};

describe("customers", () => {
  it("checks VAT numbers and tax codes", () => {
    expect(validVat("IT01987650163")).toBe(true);
    expect(validVat("01987650163")).toBe(true);
    expect(validVat("IT0198765")).toBe(false);
    expect(validVat("DE123456789")).toBe(true);
    expect(validTaxCode("RSSMRA80A41F205X")).toBe(true);
    expect(validTaxCode("RSSMRA80")).toBe(false);
  });

  it("adds a company, cleans what was typed and names the wrong field", async () => {
    const db = await setup();
    const row = await k.create(db, sales, bianchi);
    expect(row).toMatchObject({ name: "Bianchi Costruzioni", vatNumber: "IT01987650163", sector: null, city: null });
    const wrong = await k.create(db, sales, { ...bianchi, vatNumber: "IT0198765" }).catch((e) => e);
    expect(wrong).toBeInstanceOf(CustomerInputError);
    expect(wrong.field).toBe("vatNumber");
    expect(await code(k.create(db, sales, { ...bianchi, email: "ufficio" }))).toBe("invalid");
    expect(await code(k.create(db, sales, { kind: "person", name: "  " }))).toBe("invalid");
    // A person has no VAT number, whatever was left in the form.
    const rossi = await k.create(db, sales, { kind: "person", name: "Rossi Maria", vatNumber: "IT01987650163" });
    expect(rossi.vatNumber).toBeNull();
  });

  it("edits a customer and lists them by name with the quotes they had", async () => {
    const db = await setup();
    const row = await k.create(db, sales, bianchi);
    await k.create(db, sales, { kind: "person", name: "Arianna Neri", city: "Milano" });
    const edited = await k.update(db, sales, row.id, { ...bianchi, address: "Via Roma 4", city: "Bergamo" });
    expect(edited).toMatchObject({ address: "Via Roma 4", city: "Bergamo" });

    const { v1 } = await publishedDoor(db);
    const cfg = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "Capannone Bianchi", selections: { manto: "coibentato", larghezza: 4000 } },
    });
    await withTenant(db, { organizationId: "org-a" }, (tx) =>
      tx.update(schema.configurations).set({ customerId: row.id }).where(eq(schema.configurations.id, cfg.id)),
    );
    const quote = await q.create(db, sales, { configurationId: cfg.id, date, issuer: { name: "Aurora" } });
    expect((await q.get(db, sales, quote.id)).reproducible).toBe(true);

    const list = await k.list(db, sales);
    expect(list.map((r) => [r.name, r.quotes])).toEqual([
      ["Arianna Neri", 0],
      ["Bianchi Costruzioni", 1],
    ]);
    expect(list[1]?.quoted).not.toBe("0");
    expect((await k.get(db, sales, row.id)).city).toBe("Bergamo");
    expect((await q.list(db, sales)).map((x) => x.customerId)).toEqual([row.id]);
    expect(await k.count(db, sales)).toBe(2);
  });

  it("keeps each organization's customers to itself", async () => {
    const db = await setup();
    const row = await k.create(db, sales, bianchi);
    const other = ctx("u-other", "owner", "org-b");
    expect(await k.list(db, other)).toEqual([]);
    expect(await code(k.get(db, other, row.id))).toBe("not_found");
    expect(await code(k.update(db, other, row.id, bianchi))).toBe("not_found");
    expect(await code(k.create(db, modeler, bianchi))).toBe("forbidden");
  });
});
