import { describe, expect, it } from "vitest";
import { pb300Model, pb300PriceList } from "../sectors/pb300.ts";
import { availableValues, compile, validateModel } from "../src/engine.ts";
import { price } from "../src/price.ts";
import { attr, because, roundTrip } from "./helpers.ts";

const cm = compile(roundTrip(pb300Model));
const lists = [roundTrip(pb300PriceList)];
const today = { date: "2026-12-21" };

describe("pergola bioclimatica PB-300 (boards G2, G26)", () => {
  it("passes static analysis", () => {
    expect(validateModel(cm)).toEqual({ ok: true, diagnostics: [] });
  });

  it("opens priced, on the boards' proposed pergola: 8.412,00 €", () => {
    const q = price(cm, lists, {}, today);
    expect(q.ok && q.net).toBe("841200");
    expect(q.ok && q.lines.map((l) => l.label)).toEqual([
      "Base PB-300",
      "Montante centrale · R-07",
      "Lamelle orientabili · 18 pz",
      "RAL 7016 · maggiorazione 8%",
    ]);
  });

  it("R-07 holds the central post past 3.600 mm, and the recess stops at 3.000 mm", () => {
    const dm = availableValues(cm, { larghezza: 4000, profondita: 3500 });
    expect(because(dm, "montante_centrale", false)).toBe("r_07");
    expect(because(dm, "installazione", "incasso")).toBe("incasso_larghezza");
    expect(attr(availableValues(cm, { larghezza: 3000 }), "montante_centrale").options?.every((o) => o.allowed)).toBe(
      true,
    );
  });

  it.each([
    // Up to 14 m² the base covers it; past them, 440 € for each square metre.
    [2000, 2000, "799200", null],
    [4000, 3500, "841200", null],
    [4001, 3500, "841354", "154"],
    [4500, 3500, "918200", "77000"],
    [6000, 4500, "1413200", "572000"],
  ])("prices the surface past 14 m²: %i × %i mm", (larghezza, profondita, net, extra) => {
    const q = price(cm, lists, { larghezza, profondita }, today);
    expect(q.ok && q.net).toBe(net);
    expect((q.ok && q.lines.find((l) => l.id === "superficie_oltre")?.amount) || null).toBe(extra);
  });

  it("standing against a wall costs 340 € less", () => {
    const q = price(cm, lists, { installazione: "addossata" }, today);
    expect(q.ok && q.net).toBe("807200");
  });

  it("prices a pergola narrow enough to go without the central post", () => {
    const q = price(cm, lists, { larghezza: 3000 }, today);
    expect(q.ok && q.net).toBe("799200");
    expect(q.ok && q.lines.map((l) => l.id)).not.toContain("montante");
  });

  it("says why there is no price while a choice a price line reads is still open", () => {
    const open = roundTrip(pb300Model);
    for (const a of open.attributes) if (a.id === "montante_centrale") delete (a as { default?: unknown }).default;
    const q = price(compile(open), lists, { larghezza: 3000 }, today);
    expect(q).toEqual({ ok: false, reason: "the condition of montante is not determined" });
  });
});
