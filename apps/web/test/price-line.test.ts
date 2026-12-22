// The price detail line by line (F5.1.7, board G27): the engine's working read back in words, amounts untouched.
import { describe, expect, it } from "vitest";
import { priceLineLabel } from "@/lib/quote/price-line";

const words = { pieces: "pz", surcharge: "maggiorazione", discount: "sconto" };
const it_ = (label: string, detail?: string) => priceLineLabel({ label, detail }, "it", words);

describe("price lines", () => {
  it("adds pieces, metres and square metres to a per-unit price", () => {
    expect(it_("Lamelle orientabili", "18 × 7000 / 1")).toBe("Lamelle orientabili · 18 pz");
    expect(it_("Montante", "1 × 42000 / 1")).toBe("Montante");
    expect(it_("Gronda", "4500 × 3200 / 1000")).toBe("Gronda · 4,5 m");
    expect(it_("Telo", "12250000 × 4900 / 1000000")).toBe("Telo · 12,25 m²");
    expect(it_("Altro", "7 × 10 / 25")).toBe("Altro");
  });

  it("names a percentage a surcharge or a discount", () => {
    expect(it_("RAL 7016", "800 bp of 690000")).toBe("RAL 7016 · maggiorazione 8%");
    expect(it_("Rivenditore", "-1500 bp of 76000")).toBe("Rivenditore · sconto 15%");
    expect(it_("Base PB-300")).toBe("Base PB-300");
  });
});
