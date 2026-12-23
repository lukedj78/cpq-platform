import { emptyDraft } from "@cpq-platform/engine";
import type { SiteRequestNotice } from "@cpq-platform/services";
import { describe, expect, it } from "vitest";
import { renderRequestPdf } from "../lib/quote/site-request-pdf";
import {
  REQUEST_CSV_COLUMNS,
  requestChoices,
  requestCsv,
  requestEstimate,
  requestProductLine,
} from "../lib/widget/request-files";

const document = emptyDraft("porta", "Porta");
document.model.attributes = [
  { id: "manto", label: "Manto", type: "enum", options: [{ id: "coibentato", label: "Coibentato, 40 mm" }] },
  { id: "larghezza", label: "Larghezza", type: "quantity", unit: "mm", min: 1000, max: 8000 },
  { id: "oblo", label: "Oblò", type: "boolean" },
] as typeof document.model.attributes;

const notice: SiteRequestNotice = {
  request: {
    id: "r1",
    name: "Luca Marini",
    email: "l.marini@esempio.it",
    phone: "=1+2",
    postcode: "24100",
    message: 'Montaggio a marzo, "se possibile"\nGrazie',
    status: "new",
    createdAt: new Date("2026-12-22T10:00:00Z"),
    configurationId: "c1",
    code: "CFG-2612-7KQ",
    productName: "Porta sezionale",
    productKey: "porta",
    size: { width: 4000, depth: 3500, units: "mm" },
    gross: "122000",
    currency: "EUR",
    versionNumber: 3,
    versionSha: "a91f3c2".padEnd(64, "0"),
    locale: "it",
  },
  organizationName: "Valbrina Serramenti",
  organizationSlug: "valbrina",
  selections: {},
  document,
  values: { larghezza: 4000, manto: "coibentato", oblo: false },
  recipients: [{ email: "sara@valbrina.test", name: "Sara" }],
};

describe("the files of a website request (F6.8.13)", () => {
  const choices = requestChoices(notice, "it", { yes: "Sì", no: "No" });

  it("reads each value as the configurator does, in the model's order", () => {
    expect(choices).toEqual([
      { id: "manto", label: "Manto", value: "coibentato", text: "Coibentato, 40 mm" },
      { id: "larghezza", label: "Larghezza", value: "4000", text: "4.000 mm" },
      { id: "oblo", label: "Oblò", value: "false", text: "No" },
    ]);
    expect(requestProductLine(notice, "it")).toBe("Porta sezionale · 4.000 × 3.500");
    expect(requestEstimate(notice, "it")).toMatch(/1\.220,00/);
  });

  it("writes one CSV row per choice, with fixed columns a management system maps once", () => {
    const csv = requestCsv(notice, choices);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).trimEnd().split("\r\n");
    expect(lines[0]).toBe(REQUEST_CSV_COLUMNS.join(","));
    // The message's comma, quotes and line break stay in one quoted field.
    expect(csv).toContain('"Montaggio a marzo, ""se possibile""\nGrazie"');
    // A value a spreadsheet would run as a formula is kept as text.
    expect(csv).toContain(",'=1+2,");
    expect(csv).toContain(',manto,Manto,coibentato,"Coibentato, 40 mm"\r\n');
    expect(csv).toContain(",122000,EUR,larghezza,Larghezza,4000,4.000 mm\r\n");
    expect(csv.match(/CFG-2612-7KQ/g)).toHaveLength(3);
  });

  it("prints the same PDF for the same request", async () => {
    const data = {
      organization: notice.organizationName,
      code: notice.request.code,
      receivedAt: "22 dic 2026, 11:00",
      productLine: requestProductLine(notice, "it"),
      version: "v3 · a91f3c2",
      contact: notice.request,
      choices,
      estimate: requestEstimate(notice, "it"),
      createdAt: notice.request.createdAt,
    };
    const labels = Object.fromEntries(
      [
        "title",
        "received",
        "configuration",
        "version",
        "customer",
        "name",
        "email",
        "phone",
        "postcode",
        "message",
        "choices",
        "estimate",
        "footer",
      ].map((k) => [k, k]),
    ) as unknown as Parameters<typeof renderRequestPdf>[1];
    const a = await renderRequestPdf(data, labels);
    const b = await renderRequestPdf(data, labels);
    expect(a.subarray(0, 5).toString()).toBe("%PDF-");
    expect(a.equals(b)).toBe(true);
  });
});
