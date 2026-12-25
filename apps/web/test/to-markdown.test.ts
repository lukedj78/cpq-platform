import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { toMarkdown, UnreadableDocument } from "@/lib/server/documents/to-markdown";

/** A PDF whose pages carry these lines of text; an empty page holds nothing anydoc can read without OCR. */
async function pdf(pages: string[][]) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const lines of pages) {
    const page = doc.addPage([595, 842]);
    lines.forEach((text, i) => {
      page.drawText(text, { x: 72, y: 760 - i * 20, size: 11, font });
    });
  }
  return doc.save();
}

const codeOf = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e: unknown) => (e instanceof UnreadableDocument ? e.code : "other"),
  );

describe("reading documents as Markdown on our servers (F4.2.2)", () => {
  it("reads a PDF page by page and marks where each page starts", async () => {
    const out = await toMarkdown(
      await pdf([["Listino PA-200", "Prezzo base 120 euro al metro."], ["Larghezza massima 3000 mm."]]),
      "application/pdf",
    );
    expect(out.pages).toBe(2);
    expect(out.unread).toEqual([]);
    const [one, two] = out.markdown.split("<!-- page 2 -->");
    expect(one).toMatch(/^<!-- page 1 -->/);
    expect(one).toContain("Prezzo base 120 euro al metro.");
    expect(two).toContain("Larghezza massima 3000 mm.");
  });

  it("names the pages it could not read, and refuses a PDF with none to read", async () => {
    const out = await toMarkdown(await pdf([["Scheda tecnica"], []]), "application/pdf");
    expect(out).toMatchObject({ pages: 2, unread: [2] });
    expect(out.markdown).toContain("<!-- page 2 -->");
    expect(await codeOf(toMarkdown(await pdf([[]]), "application/pdf"))).toBe("needsOcr");
  });

  it("reads CSV and plain text, and leaves pictures to be read another way", async () => {
    const csv = await toMarkdown(new TextEncoder().encode("codice,prezzo\nPA-200,120\n"), "text/csv");
    expect(csv.markdown).toContain("PA-200");
    expect(csv.pages).toBeNull();
    expect((await toMarkdown(new TextEncoder().encode("# Note\n"), "text/markdown")).markdown).toBe("# Note\n");
    expect(await codeOf(toMarkdown(new Uint8Array([0xff, 0xd8, 0xff]), "image/jpeg"))).toBe("image");
    expect(await codeOf(toMarkdown(new Uint8Array([1, 2, 3]), "application/msword"))).not.toBe("ok");
  });
});
