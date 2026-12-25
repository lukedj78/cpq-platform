// F4.9: eve proposes a configuration, the engine answers on the published version as the configurator would.
import { describe, expect, it } from "vitest";
import { configureAssistantService as a } from "../src/configure-assistant.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, ctx, sales, setup } from "./harness.ts";

const today = "2026-12-24";

describe("configuring with eve (F4.9)", () => {
  it("reads what the product offers: attributes, options and ranges of the published version", async () => {
    const db = await setup();
    const { product } = await publishedDoor(db);
    const read = await a.read(db, sales, product.id);
    expect(read).toMatchObject({ productId: product.id, name: "Porta industriale", version: 1 });
    expect(read.attributes).toEqual([
      { id: "larghezza", type: "integer", required: true, min: 1000, max: 8000 },
      { id: "manto", type: "enum", required: true, options: [{ id: "acciaio" }, { id: "coibentato" }] },
    ]);
  });

  it("prices a complete proposal and asks only for what is missing (F4.9.2, F4.9.5)", async () => {
    const db = await setup();
    const { product } = await publishedDoor(db);
    const full = await a.propose(db, sales, {
      productId: product.id,
      selections: { larghezza: 4000, manto: "acciaio" },
      date: today,
      locale: "it",
    });
    expect(full).toMatchObject({ status: "valid", missing: [], ask: null, blocked: [], errors: [] });
    expect(full.price).toMatchObject({ currency: "EUR", net: "100000" });

    const half = await a.propose(db, sales, {
      productId: product.id,
      selections: { larghezza: 4000 },
      date: today,
      locale: "it",
    });
    expect(half.status).toBe("incomplete");
    expect(half.missing).toEqual([{ id: "manto", options: ["acciaio", "coibentato"] }]);
    expect(half.ask).toEqual({ id: "manto", options: ["acciaio", "coibentato"] });

    // Nothing asked yet: one question, the first attribute in the configurator's order.
    const none = await a.propose(db, sales, { productId: product.id, selections: {}, date: today, locale: "it" });
    expect(none.missing.map((m) => m.id)).toEqual(["larghezza", "manto"]);
    expect(none.ask).toEqual({ id: "larghezza", min: 1000, max: 8000 });
  });

  it("refuses what the model rules out, in the model's words (F4.9.3, F4.9.4)", async () => {
    const db = await setup();
    const { product } = await publishedDoor(db);
    const wide = await a.propose(db, sales, {
      productId: product.id,
      selections: { larghezza: 7000, manto: "acciaio" },
      date: today,
      locale: "it",
    });
    expect(wide.status).toBe("invalid");
    expect(wide.blocked).toEqual([
      { id: "acciaio_max", kind: "constraint", message: "Il manto in acciaio arriva a 6 m" },
    ]);
    expect(wide.price).toBeNull();
    // A refusal comes before any question.
    expect(wide.ask).toBeNull();

    const unknown = await a.propose(db, sales, {
      productId: product.id,
      selections: { larghezza: 4000, manto: "legno" },
      date: today,
      locale: "it",
    });
    expect(unknown.status).toBe("invalid");
    expect(unknown.errors.map((e) => e.attribute)).toEqual(["manto"]);
  });

  it("refuses selections that are not attribute values, and another tenant's product", async () => {
    const db = await setup();
    const { product } = await publishedDoor(db);
    expect(
      await code(a.propose(db, sales, { productId: product.id, selections: "tutto", date: today, locale: "it" })),
    ).toBe("invalid");
    expect(await code(a.read(db, ctx("u-other", "owner", "org-b"), product.id))).toBe("not_found");
  });
});
