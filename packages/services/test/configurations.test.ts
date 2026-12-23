// Saved configurations (Fetta A step 6): the server runs the engine on the stored version.
import { E } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { configurationService as c, configurationCode, configurationNumber } from "../src/configurations.ts";
import { modelService as m } from "../src/models.ts";
import { priceListService as priceLists } from "../src/price-lists.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, ctx, modeler, owner, sales, setup } from "./harness.ts";

describe("configuration codes", () => {
  it("are unique per number, three characters up to 32,767, and never a visible counter", () => {
    const at = new Date("2024-12-03T10:00:00Z");
    const codes = Array.from({ length: 32 ** 3 }, (_, n) => configurationCode(n, at));
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes[1]).toMatch(/^CFG-2412-[0-9A-HJKMNP-TV-Z]{3}$/);
    expect(codes[1]).not.toBe("CFG-2412-001");
    expect(configurationCode(32 ** 3, at)).toMatch(/^CFG-2412-[0-9A-Z]{4}$/);
  });

  it("read back to their number, forgiving case, dashes and look-alike letters", () => {
    const at = new Date("2024-12-03T10:00:00Z");
    for (const n of [1, 2, 37, 1000, 32 ** 3 - 1, 32 ** 3, 99_999]) {
      const typed = configurationCode(n, at).toLowerCase().replaceAll("1", "l").replaceAll("0", "o").replace("-", " ");
      expect(configurationNumber(typed)).toEqual({ number: n, yymm: "2412" });
    }
    expect(configurationNumber("PR-2026-0412")).toBeNull();
    expect(configurationNumber("CFG-2412-UUU")).toBeNull();
  });
});

describe("opening a configuration by its code (G14)", () => {
  it("finds it in its own organization only, with today's price on its version and on the latest", async () => {
    const db = await setup();
    const { product, v1 } = await publishedDoor(db);
    const date = "2026-12-19";
    const a = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "Capannone Rossi", selections: { manto: "coibentato", larghezza: 4000 } },
    });
    const found = await c.byCode(db, sales, { code: a.code.toLowerCase(), date });
    expect(found).toMatchObject({
      id: a.id,
      code: a.code,
      name: "Capannone Rossi",
      source: "team",
      productName: "Porta industriale",
      customer: null,
      own: { number: 1, status: "valid", gross: "122000", currency: "EUR" },
      latest: null,
    });

    // Not in another organization, not with another month, not a code at all.
    expect(await code(c.byCode(db, ctx("u-y", "sales", "org-b"), { code: a.code, date }))).toBe("not_found");
    const wrongMonth = `CFG-${a.code.slice(4, 6) === "99" ? "98" : "99"}${a.code.slice(6)}`;
    expect(await code(c.byCode(db, sales, { code: wrongMonth, date }))).toBe("not_found");
    expect(await code(c.byCode(db, sales, { code: "ciao", date }))).toBe("not_found");

    // A newer version: priced on both, it stays on its own.
    await m.applyCommand(db, modeler, product.id, { type: "product.rename", label: "Porta sezionale" });
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    await m.publish(db, modeler, product.id);
    expect(await c.byCode(db, sales, { code: a.code, date })).toMatchObject({
      own: { number: 1, gross: "122000" },
      latest: { number: 2, status: "valid", gross: "122000" },
    });
  });
});

describe("prices without VAT (G1)", () => {
  it("are read back at the VAT that applied when each was saved", async () => {
    const db = await setup();
    const { v1 } = await publishedDoor(db);
    // Dated today, as the app saves: the lists are read back as they stood that moment.
    const date = new Date().toISOString().slice(0, 10);
    const input = (name: string) => ({ name, selections: { manto: "coibentato", larghezza: 4000 } });
    const own = await c.save(db, sales, { versionId: v1.id, date, input: input("Senza listino") });
    const list = await priceLists.create(db, modeler, { name: "Ristrutturazioni" });
    await priceLists.save(db, modeler, list.id, {
      name: "Ristrutturazioni",
      basisPoints: -1000,
      currency: "EUR",
      rounding: "halfUp",
      vatBasisPoints: 1000,
      audience: "everyone",
    });
    const reduced = await c.save(db, sales, { versionId: v1.id, date, input: input("Con il listino") });
    const open = await c.save(db, sales, { versionId: v1.id, date, input: { name: "Vuota", selections: {} } });

    expect([own.gross, reduced.gross]).toEqual(["122000", "99000"]);
    const nets = await c.nets(db, sales);
    expect(nets.get(own.id)).toBe("100000");
    expect(nets.get(reduced.id)).toBe("90000");
    expect(nets.has(open.id)).toBe(false);
    expect(await c.nets(db, ctx("u-y", "sales", "org-b"))).toEqual(new Map());
  });
});

describe("saved configurations", () => {
  it("saves with the engine's status and price, numbers per tenant, and reopens on its version", async () => {
    const db = await setup();
    const { product, v1 } = await publishedDoor(db);
    const date = "2026-12-19";

    const a = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "Capannone Rossi", selections: { manto: "coibentato", larghezza: 4000 } },
    });
    const yymm = a.createdAt.toISOString().slice(2, 7).replace("-", "");
    const [first, second] = [configurationCode(1, a.createdAt), configurationCode(2, a.createdAt)];
    expect(first).toMatch(new RegExp(`^CFG-${yymm}-[0-9A-HJKMNP-TV-Z]{3}$`));
    expect(a).toMatchObject({ code: first, status: "valid", gross: "122000", currency: "EUR" });

    const b = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "Troppo larga", selections: { manto: "acciaio", larghezza: 7000 } },
    });
    expect(b).toMatchObject({ code: second, status: "invalid" });

    // Another tenant starts its own sequence and sees nothing of org-a.
    const other = ctx("u-y", "sales", "org-b");
    expect(await c.list(db, other)).toEqual([]);
    expect(await code(c.get(db, other, a.id))).toBe("not_found");

    const updated = await c.save(db, sales, {
      versionId: v1.id,
      date,
      configurationId: b.id,
      input: { name: "Ora va", selections: { manto: "acciaio", larghezza: 5000 } },
    });
    expect(updated).toMatchObject({ code: second, status: "valid", name: "Ora va" });

    const view = await c.get(db, sales, a.id);
    expect(view).toMatchObject({ code: first, productId: product.id, versionNumber: 1, outdated: false });
    expect(view.selections).toEqual({ manto: "coibentato", larghezza: 4000 });

    expect((await c.list(db, sales)).map((r) => r.code)).toEqual([second, first]);

    // A new version marks old configurations as outdated; they keep their own version.
    await m.applyCommand(db, modeler, product.id, { type: "product.rename", label: "Porta sezionale" });
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    const v2 = await m.publish(db, modeler, product.id);
    expect(await c.get(db, sales, a.id)).toMatchObject({ versionNumber: 1, outdated: true });
    expect(
      await code(
        c.save(db, sales, { versionId: v2.id, date, configurationId: a.id, input: { name: "x", selections: {} } }),
      ),
    ).toBe("conflict");

    await c.remove(db, sales, a.id);
    expect(await code(c.get(db, sales, a.id))).toBe("not_found");
  });

  it("refuses bad input and roles that do not make quotes", async () => {
    const db = await setup();
    const { v1 } = await publishedDoor(db);
    const date = "2026-12-19";
    expect(await code(c.save(db, sales, { versionId: v1.id, date, input: { name: " ", selections: {} } }))).toBe(
      "invalid",
    );
    expect(
      await code(c.save(db, sales, { versionId: v1.id, date, input: { name: "x", selections: { a: { b: 1 } } } })),
    ).toBe("invalid");
    expect(await code(c.save(db, modeler, { versionId: v1.id, date, input: { name: "x", selections: {} } }))).toBe(
      "forbidden",
    );
    expect(await code(c.list(db, modeler))).toBe("forbidden");
    // An operator's read-only support access reads what the role reads, and changes nothing.
    const support = { ...sales, readOnly: true };
    expect(await c.list(db, support)).toEqual([]);
    expect(await code(c.save(db, support, { versionId: v1.id, date, input: { name: "x", selections: {} } }))).toBe(
      "forbidden",
    );
  });
});

describe("effect of a new version on saved configurations (D26)", () => {
  it("counts the ones that stay, change price or become invalid", async () => {
    const db = await setup();
    const { product, v1 } = await publishedDoor(db);
    const date = "2026-12-19";
    for (const [name, selections] of [
      ["coibentata", { manto: "coibentato", larghezza: 4000 }],
      ["acciaio stretta", { manto: "acciaio", larghezza: 3000 }],
      ["acciaio larga", { manto: "acciaio", larghezza: 5000 }],
    ] as const)
      await c.save(db, sales, { versionId: v1.id, date, input: { name, selections } });

    await m.applyCommand(db, modeler, product.id, {
      type: "constraint.update",
      constraint: {
        id: "acciaio_max",
        severity: "hard",
        expr: E.implies(E.eq("manto", "acciaio"), E.cmp("<=", E.ref("larghezza"), E.lit(4000))),
        message: "Il manto in acciaio arriva a 4 m",
      },
    });
    await m.applyCommand(db, modeler, product.id, {
      type: "priceRule.add",
      priceList: "listino",
      rule: {
        type: "fixed",
        id: "coibentato",
        label: "Coibentato",
        when: E.eq("manto", "coibentato"),
        amount: "20000",
      },
    });
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    const v2 = await m.publish(db, modeler, product.id);

    expect(await c.impactOf(db, sales, { fromVersionId: v1.id, toVersionId: v2.id, date })).toEqual({
      total: 3,
      same: 1,
      priceChanged: 1,
      averageChangeBasisPoints: 2000,
      invalid: 1,
    });
    expect(
      await code(c.impactOf(db, ctx("u-x", "owner", "org-b"), { fromVersionId: v1.id, toVersionId: v2.id, date })),
    ).toBe("not_found");
  });
});

describe("deprecated versions (D28)", () => {
  it("take no new configuration from their day on; the saved ones keep working and the version stays as it was", async () => {
    const db = await setup();
    const { product, v1 } = await publishedDoor(db);
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    const v2 = await m.publish(db, modeler, product.id);
    const input = { name: "Rossi", selections: { manto: "coibentato", larghezza: 4000 } };
    const saved = await c.save(db, sales, { versionId: v1.id, date: "2027-01-20", input });

    const p = { versionId: v1.id, from: "2027-02-01", replacedBy: v2.id, notify: true };
    expect(await code(m.deprecateVersion(db, sales, p))).toBe("forbidden");
    expect(await code(m.deprecateVersion(db, modeler, { ...p, replacedBy: v1.id }))).toBe("invalid");
    expect(await code(m.deprecateVersion(db, modeler, { ...p, from: "1 febbraio" }))).toBe("invalid");
    expect(await code(m.deprecateVersion(db, ctx("u-x", "owner", "org-b"), p))).toBe("not_found");
    await m.deprecateVersion(db, modeler, p);
    expect(await code(m.deprecateVersion(db, modeler, p))).toBe("conflict");
    expect(await code(m.deprecateVersion(db, modeler, { ...p, versionId: v2.id, replacedBy: v1.id }))).toBe("invalid");

    // The day before it still takes new configurations; from the day on it points to the replacement.
    await c.save(db, sales, { versionId: v1.id, date: "2027-01-31", input });
    expect(await code(c.save(db, sales, { versionId: v1.id, date: "2027-02-01", input }))).toBe("conflict");
    await c.save(db, sales, { versionId: v2.id, date: "2027-02-01", input });
    const again = await c.save(db, sales, { versionId: v1.id, date: "2027-03-01", configurationId: saved.id, input });
    expect(again.status).toBe("valid");

    const history = await m.versionHistory(db, sales, product.id);
    expect(history.versions.map((v) => [v.number, v.configurations, v.deprecated])).toEqual([
      [2, 1, null],
      [1, 2, { from: "2027-02-01", replacedBy: 2 }],
    ]);
    expect((await m.getVersion(db, sales, v1.id)).documentSha256).toBe(v1.documentSha256);
  });
});
