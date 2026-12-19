// Saved configurations (Fetta A step 6): the server runs the engine on the stored version.
import type { Db } from "@cpq-platform/db";
import { E } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { configurationService as c } from "../src/configurations.ts";
import { modelService as m } from "../src/models.ts";
import { code, ctx, modeler, owner, sales, setup } from "./harness.ts";

async function publishedDoor(db: Db) {
  const product = await m.createProduct(db, modeler, { key: "porta", name: "Porta industriale" });
  const commands = [
    { type: "attribute.add", attribute: { id: "larghezza", type: "integer", min: 1000, max: 8000 } },
    {
      type: "attribute.add",
      attribute: { id: "manto", type: "enum", options: [{ id: "acciaio" }, { id: "coibentato" }] },
    },
    {
      type: "constraint.add",
      constraint: {
        id: "acciaio_max",
        severity: "hard",
        expr: E.implies(E.eq("manto", "acciaio"), E.cmp("<=", E.ref("larghezza"), E.lit(6000))),
        message: "Il manto in acciaio arriva a 6 m",
      },
    },
    {
      type: "priceList.add",
      priceList: {
        schemaVersion: 1,
        id: "listino",
        version: 1,
        productId: "porta",
        currency: "EUR",
        rounding: "halfUp",
        vatBasisPoints: 2200,
        rules: [{ type: "fixed", id: "base", label: "Base", amount: "100000" }],
      },
    },
  ];
  for (const cmd of commands) await m.applyCommand(db, modeler, product.id, cmd);
  await m.requestReview(db, modeler, product.id);
  await m.approve(db, owner, product.id);
  const v1 = await m.publish(db, modeler, product.id);
  return { product, v1 };
}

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
    expect(a).toMatchObject({ code: "CFG-0001", status: "valid", gross: "122000", currency: "EUR" });

    const b = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "Troppo larga", selections: { manto: "acciaio", larghezza: 7000 } },
    });
    expect(b).toMatchObject({ code: "CFG-0002", status: "invalid" });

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
    expect(updated).toMatchObject({ code: "CFG-0002", status: "valid", name: "Ora va" });

    const view = await c.get(db, sales, a.id);
    expect(view).toMatchObject({ code: "CFG-0001", productId: product.id, versionNumber: 1, outdated: false });
    expect(view.selections).toEqual({ manto: "coibentato", larghezza: 4000 });

    expect((await c.list(db, sales)).map((r) => r.code)).toEqual(["CFG-0002", "CFG-0001"]);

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
  });
});
