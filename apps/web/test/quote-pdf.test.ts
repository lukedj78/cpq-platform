import { emptyDraft } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { quoteData, quoteSummary } from "../lib/quote/quote-data";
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
  positions: "Posizioni",
  extras: "Voci extra",
  drawings: "Pianta",
  drawingMeasures: (d: { width: string; depth: string; height: string }) =>
    `pianta in scala, larghezza ${d.width} · profondità ${d.depth} · altezza ${d.height}`,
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

  it("writes the day of the prices as people do, not as the database does", () => {
    expect(quoteData(snapshot, "it", { yes: "Sì", no: "No" }).priceDate).toBe("19 dic 2026");
  });

  it("sums a position up in words that stand on their own: no bare yes or no, nothing said twice", () => {
    const doc = structuredClone(document);
    doc.model.attributes = [
      ...document.model.attributes,
      { id: "altezza", label: "Altezza", type: "quantity", unit: "mm", min: 1000, max: 8000 },
      { id: "motore", label: "Motore", type: "boolean" },
      { id: "retro", label: "Retro", type: "enum", options: [{ id: "coibentato", label: "Coibentato" }] },
      { id: "pezzi", label: "Pezzi", type: "integer", min: 1 },
      { id: "note", label: "Note", type: "string" },
    ] as typeof document.model.attributes;
    doc.priceLists = [{ id: "listino", quantityAttr: "pezzi" }] as unknown as typeof document.priceLists;
    const values = { ...snapshot.evaluation.values, altezza: 2500, motore: true, retro: "coibentato", pezzi: 2 };
    const q = { ...snapshot, document: doc, evaluation: { values: { ...values, note: "Al piano" } } };
    expect(quoteSummary(q, "it")).toBe("4.000 × 2.500 mm · Coibentato · Motore · Note: Al piano");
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

  it("draws each position's plan, the same every time (F3.8.3)", async () => {
    // A one-sash window cut at mid height: the frame's two jambs, the glass, the sash's sweep, a wall either side.
    const plan = {
      bounds: { min: [0, 0] as [number, number], max: [1200, 70] as [number, number] },
      depth: [0, 70] as [number, number],
      height: 1400,
      shapes: [
        {
          points: [
            [-300, 0],
            [0, 0],
            [0, 300],
            [-300, 300],
          ] as [number, number][],
          seeThrough: false,
          scenery: true,
        },
        {
          points: [
            [0, 0],
            [70, 0],
            [70, 70],
            [0, 70],
          ] as [number, number][],
          seeThrough: false,
          scenery: false,
        },
        {
          points: [
            [1130, 0],
            [1200, 0],
            [1200, 70],
            [1130, 70],
          ] as [number, number][],
          seeThrough: false,
          scenery: false,
        },
        {
          points: [
            [70, 30],
            [1130, 30],
            [1130, 34],
            [70, 34],
          ] as [number, number][],
          seeThrough: true,
          scenery: false,
        },
      ],
      swings: [
        {
          pivot: [70, 0] as [number, number],
          closed: [1130, 0] as [number, number],
          open: [70, -1060] as [number, number],
          sweep: 0 as const,
        },
      ],
      slides: [],
    };
    const drawing = { number: 1, product: "Finestra", picture: null, plan };
    const d = quoteData(snapshot, "it", { yes: "Sì", no: "No" });
    const plain = await renderQuotePdf(d, labels, "it");
    const a = await renderQuotePdf(d, labels, "it", null, [drawing]);
    const b = await renderQuotePdf(quoteData(snapshot, "it", { yes: "Sì", no: "No" }), labels, "it", null, [drawing]);
    expect(a.equals(b)).toBe(true);
    expect(a.length).toBeGreaterThan(plain.length);
  });

  it("shows the picture of the product frozen with the quote (F3.10.7)", async () => {
    const picture = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAFElEQVR4nGOs6FnAgA0wYRWlkwQA9sIBsDLTaugAAAAASUVORK5CYII=",
      "base64",
    );
    const d = quoteData(snapshot, "it", { yes: "Sì", no: "No" });
    const plain = await renderQuotePdf(d, labels, "it");
    const a = await renderQuotePdf(d, labels, "it", null, [{ number: 1, product: "Finestra", picture, plan: null }]);
    const b = await renderQuotePdf(d, labels, "it", null, [{ number: 1, product: "Finestra", picture, plan: null }]);
    expect(a.equals(b)).toBe(true);
    expect(a.toString("latin1")).toContain("/Subtype /Image");
    expect(plain.toString("latin1")).not.toContain("/Subtype /Image");
  });
});
