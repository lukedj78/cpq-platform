import { describe, expect, it } from "vitest";
import { pergolaPriceList } from "../sectors/pergola.ts";
import { windowPriceList2026, windowPriceList2027 } from "../sectors/window.ts";
import { netOfGross, type PriceBreakdown, price, roundDiv } from "../src/price.ts";
import { pergolaCm, roundTrip, windowCm } from "./helpers.ts";

const w = windowCm();
/** A list for one customer, which no pack carries: dealer discount, reduced VAT (renovation). */
const windowPriceListDealer = {
  ...windowPriceList2026,
  id: "listino_finestre_rivenditore",
  customerId: "cliente_042",
  vatBasisPoints: 1000,
  rules: [
    ...windowPriceList2026.rules,
    { type: "percent", id: "sconto_rivenditore", label: "Sconto rivenditore", basisPoints: -1500 },
  ],
};

const lists = roundTrip([windowPriceList2026, windowPriceList2027, windowPriceListDealer]);
const sel = {
  tipologia: "due_ante",
  materiale: "pvc",
  larghezza: 1400,
  altezza: 1600,
  colore_esterno: "noce",
  zanzariera: true,
  zanzariera_tipo: "plisse",
};

describe("rounding", () => {
  it("half-up and half-even on exact halves, negatives symmetric", () => {
    expect(roundDiv(5n, 2n, "halfUp")).toBe(3n);
    expect(roundDiv(5n, 2n, "halfEven")).toBe(2n);
    expect(roundDiv(7n, 2n, "halfEven")).toBe(4n);
    expect(roundDiv(-5n, 2n, "halfUp")).toBe(-3n);
    expect(roundDiv(1n, 3n, "halfUp")).toBe(0n);
  });
});

describe("the net a gross was made from", () => {
  it("is found exactly, at any amount, rate and rounding", () => {
    for (const rounding of ["halfUp", "halfEven"] as const)
      for (const rate of [0, 400, 1000, 2200, 10000])
        for (let net = -50n; net < 3000n; net++)
          expect(netOfGross(net + roundDiv(net * BigInt(rate), 10000n, rounding), rate, rounding)).toBe(net);
  });

  it("is null when that rate makes no such gross", () => {
    // 22% goes from 2 (2,44) to 3 (3,66): nothing gives 3.
    expect(netOfGross(3n, 2200, "halfUp")).toBeNull();
  });
});

describe("price", () => {
  it("breakdown in minor units, every line rounded once", () => {
    const p = price(w, lists, sel, { date: "2026-12-19" }) as PriceBreakdown;
    expect(p.ok).toBe(true);
    expect(p.priceListVersion).toBe(1);
    expect(p.lines.map((l) => [l.id, l.amount])).toEqual([
      ["base_due_ante", "14000"],
      ["mq_pvc", "47040"],
      ["zanzariera_base", "6000"],
      ["zanzariera_mq", "8960"],
      ["pellicola_legno", "9120"],
    ]);
    expect([p.net, p.vat, p.gross]).toEqual(["85120", "18726", "103846"]);
  });

  it("validity dates select the 2027 list", () => {
    const p = price(w, lists, sel, { date: "2027-02-01" }) as PriceBreakdown;
    expect(p.priceListVersion).toBe(2);
    expect(p.lines.at(-1)).toMatchObject({ id: "adeguamento_2027", amount: "3040" }); // 4% of 76000
  });

  it("customer list wins for that customer: discount and reduced VAT", () => {
    const p = price(w, lists, sel, { date: "2026-12-19", customerId: "cliente_042" }) as PriceBreakdown;
    expect(p.priceListId).toBe("listino_finestre_rivenditore");
    expect(p.lines.at(-1)).toMatchObject({ id: "sconto_rivenditore", amount: "-11400" });
    expect(p.vat).toBe(roundDiv(BigInt(p.net) * 1000n, 10000n, "halfUp").toString());
  });

  it("a list of example amounts prices as any other", () => {
    const sample = lists.map((l) => ({ ...l, sample: true }));
    expect(price(w, sample, sel, { date: "2026-12-19" })).toEqual(price(w, lists, sel, { date: "2026-12-19" }));
  });

  it("quantity tiers", () => {
    const p = price(w, lists, { ...sel, quantita: 12 }, { date: "2026-12-19" }) as PriceBreakdown;
    expect(p.lineTotal).toBe((85120n * 12n).toString());
    expect(p.tierDiscount).toBe((-((85120n * 12n * 500n) / 10000n)).toString());
  });

  it("minimum billable area", () => {
    const p = price(
      w,
      lists,
      { tipologia: "anta_singola", materiale: "pvc", larghezza: 500, altezza: 600 },
      { date: "2026-12-19" },
    ) as PriceBreakdown;
    expect(p.lines.find((l) => l.id === "mq_pvc")!.amount).toBe("21000");
  });

  it("refuses incomplete or invalid configurations", () => {
    expect(price(w, lists, { tipologia: "anta_singola", larghezza: 3000 }, { date: "2026-12-19" })).toMatchObject({
      ok: false,
    });
  });

  it("reproducible: recomputing from the stored snapshot gives the same total", () => {
    const snapshot = roundTrip({
      modelVersion: w.model.version,
      lists,
      selections: sel,
      context: { date: "2026-12-19" },
    });
    const a = price(w, snapshot.lists, snapshot.selections, snapshot.context);
    const b = price(windowCm(), roundTrip(lists), roundTrip(sel), { date: "2026-12-19" });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("second product: LED by the metre, half-even list", () => {
    const p = price(
      pergolaCm(),
      roundTrip([pergolaPriceList]),
      {
        prodotto: "pergola_bioclimatica",
        larghezza: 6000,
        sporgenza: 4000,
        altezza: 2500,
        led: true,
        led_lati: ["frontale", "laterale_sx"],
      },
      { date: "2026-12-19" },
    ) as PriceBreakdown;
    expect(p.lines.find((l) => l.id === "led_metro")).toMatchObject({ amount: "49000" }); // 10 m × 49.00
    expect(p.gross).toBe((BigInt(p.net) + BigInt(p.vat)).toString());
  });
});
