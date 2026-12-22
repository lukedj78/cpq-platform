// Organization price lists (ADR 0020): picked by date and customer, applied as exact rationals, rounded once.
import { describe, expect, it } from "vitest";
import { windowPriceList2026 } from "../sectors/window.ts";
import { applyOrgPriceList, type OrgPriceList, selectOrgPriceList } from "../src/org-price.ts";
import { type PriceBreakdown, price } from "../src/price.ts";
import { roundTrip, windowCm } from "./helpers.ts";

const w = windowCm();
const sel = {
  tipologia: "due_ante",
  materiale: "pvc",
  larghezza: 1400,
  altezza: 1600,
  colore_esterno: "noce",
  zanzariera: true,
  zanzariera_tipo: "plisse",
};
const base = price(w, roundTrip([windowPriceList2026]), sel, { date: "2026-12-19" }) as PriceBreakdown;
const list = (over: Partial<OrgPriceList>): OrgPriceList => ({
  schemaVersion: 1,
  id: "rivenditori",
  version: 1,
  name: "Rivenditori 2027",
  currency: "EUR",
  basisPoints: -3500,
  rounding: "halfUp",
  vatBasisPoints: 2200,
  audience: "everyone",
  ...over,
});

describe("organization price lists", () => {
  it("adds the list's percentage as one line on the product's sum, and its own VAT", () => {
    const r = applyOrgPriceList(base, list({})) as PriceBreakdown & { orgPriceListVersion: number };
    expect(r.ok).toBe(true);
    const sum = base.lines.reduce((n, l) => n + BigInt(l.amount), 0n);
    const off = r.lines.at(-1);
    expect(off).toMatchObject({ id: "rivenditori", label: "Rivenditori 2027", detail: `-3500 bp of ${sum}` });
    expect(BigInt(r.unitNet)).toBe(sum + BigInt(off?.amount ?? 0));
    expect(BigInt(r.vat)).toBe((BigInt(r.net) * 22n + 50n) / 100n);
    expect(r.orgPriceListVersion).toBe(1);
    // The same inputs give the same result.
    expect(applyOrgPriceList(base, list({}))).toEqual(r);
  });

  it("converts at a fixed rate, line by line, and refuses a list from another currency", () => {
    const chf = applyOrgPriceList(
      base,
      list({
        id: "export_ch",
        currency: "CHF",
        basisPoints: 0,
        rate: { from: "EUR", numerator: 94, denominator: 100 },
      }),
    ) as PriceBreakdown;
    expect(chf.currency).toBe("CHF");
    expect(chf.lines.map((l) => l.amount)).toEqual(
      base.lines.map((l) => ((BigInt(l.amount) * 94n + 50n) / 100n).toString()),
    );
    expect(applyOrgPriceList(base, list({ currency: "CHF" })).ok).toBe(false);
  });

  it("picks the customer's own list over everyone's, then the latest validity, never an expired one", () => {
    const all = list({ id: "base_2027", validFrom: "2027-01-01" });
    const old = list({ id: "base_2026", validTo: "2026-12-31" });
    const theirs = list({ id: "rivenditori", audience: "assigned" });
    const theirs2 = list({ id: "rivenditori", audience: "assigned", version: 2, validFrom: "2027-03-01" });
    const lists = [all, old, theirs, theirs2];
    expect(selectOrgPriceList(lists, { date: "2027-02-01" })?.id).toBe("base_2027");
    expect(selectOrgPriceList(lists, { date: "2027-02-01", assigned: "rivenditori" })?.version).toBe(1);
    expect(selectOrgPriceList(lists, { date: "2027-04-01", assigned: "rivenditori" })?.version).toBe(2);
    // A list given to a customer but not valid that day: everyone's applies.
    expect(
      selectOrgPriceList([all, list({ id: "x", audience: "assigned", validTo: "2026-01-01" })], {
        date: "2027-02-01",
        assigned: "x",
      })?.id,
    ).toBe("base_2027");
    expect(selectOrgPriceList(lists, { date: "2026-06-01" })?.id).toBe("base_2026");
    expect(selectOrgPriceList([old], { date: "2027-02-01" })).toBeUndefined();
  });
});
