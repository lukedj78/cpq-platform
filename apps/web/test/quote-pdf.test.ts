import { emptyDraft } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { quoteData } from "../lib/quote/quote-data";
import { renderQuotePdf } from "../lib/quote/quote-pdf";

const document = emptyDraft("porta", "Porta");
document.model.attributes = [
  { id: "manto", label: "Manto", type: "enum", options: [{ id: "coibentato", label: "Coibentato" }] },
  { id: "larghezza", label: "Larghezza", type: "quantity", unit: "mm", min: 1000, max: 8000 },
  { id: "oblo", label: "Oblò", type: "boolean" },
] as typeof document.model.attributes;

const snapshot = {
  code: "PR-2026-0001",
  title: "Capannone Rossi",
  issuer: { name: "Aurora Tende e Pergole" },
  productName: "Porta",
  versionNumber: 1,
  configurationCode: "CFG-0001",
  priceDate: "2026-12-19",
  createdAt: new Date("2026-12-19T10:00:00Z"),
  documentSha256: "a".repeat(64),
  evaluation: { values: { larghezza: 4000, manto: "coibentato", oblo: false } },
  breakdown: {
    ok: true as const,
    modelId: "porta",
    modelVersion: 1,
    priceListId: "listino",
    priceListVersion: 1,
    currency: "EUR",
    lines: [{ id: "base", label: "Base", amount: "180000" }],
    unitNet: "180000",
    quantity: 1,
    lineTotal: "180000",
    tierDiscount: "0",
    net: "180000",
    vat: "39600",
    gross: "219600",
  },
  document,
};

const labels = {
  quote: "Preventivo",
  issuedBy: "Emesso da",
  configuration: "Configurazione",
  product: "Prodotto",
  version: "versione",
  priceDate: "Prezzi al",
  choices: "Scelte",
  price: "Prezzo",
  net: "Imponibile",
  vat: "IVA",
  gross: "Totale",
  footer: "Generato dal motore sulla versione 1.",
};

describe("quote PDF", () => {
  it("prints the snapshot in model order with labels", () => {
    const d = quoteData(snapshot, "it", { yes: "Sì", no: "No" });
    expect(d.values).toEqual([
      { label: "Manto", value: "Coibentato" },
      { label: "Larghezza", value: "4.000 mm" },
      { label: "Oblò", value: "No" },
    ]);
    expect(d.gross.replace(/\s/g, " ")).toBe("2.196,00 €");
    expect(d.versionHash).toBe("aaaaaaaaaaaa");
  });

  it("gives the same bytes every time", async () => {
    const d = quoteData(snapshot, "it", { yes: "Sì", no: "No" });
    const a = await renderQuotePdf(d, labels, "it");
    const b = await renderQuotePdf(quoteData(snapshot, "it", { yes: "Sì", no: "No" }), labels, "it");
    expect(a.subarray(0, 5).toString()).toBe("%PDF-");
    expect(a.equals(b)).toBe(true);
  });

  it("wears the brand frozen with the quote, and hides the platform's name when asked (C38)", async () => {
    const branded = {
      ...snapshot,
      issuer: { name: snapshot.issuer.name, brand: { primary: "#2f6b4f", logo: null, hidePlatformName: true } },
    };
    const d = quoteData(branded, "it", { yes: "Sì", no: "No" });
    expect(d.brand).toEqual({ primary: "#2f6b4f", logo: null, hidePlatformName: true });
    const pdf = (await renderQuotePdf(d, labels, "it")).toString("latin1");
    expect(pdf).not.toContain("CPQ Platform");
    const plain = quoteData(snapshot, "it", { yes: "Sì", no: "No" });
    expect(plain.brand).toBeNull();
    expect((await renderQuotePdf(plain, labels, "it")).toString("latin1")).toContain("CPQ Platform");
  });
});
