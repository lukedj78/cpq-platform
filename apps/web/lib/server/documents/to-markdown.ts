import { toMarkdownBytes } from "@firecrawl/anydoc";
import { PDFDocument } from "pdf-lib";

/**
 * Reads a document as Markdown on our own servers (F4.2.2), with anydoc: nothing is sent elsewhere, so a page that
 * holds only an image is not read (no OCR). A PDF is read page by page, and each page opens with a
 * `<!-- page N -->` line, so whatever eve takes from it can name the page it came from.
 */
export interface Markdown {
  markdown: string;
  /** A PDF's pages; null for files that have none. */
  pages: number | null;
  /** A PDF's pages that hold only images and were not read. */
  unread: number[];
}

/** Why a document could not be read: anydoc's own codes, and `image` for a picture. */
export class UnreadableDocument extends Error {
  constructor(readonly code: string) {
    super(`document not readable: ${code}`);
  }
}

const anydocCode = (e: unknown) =>
  typeof e === "object" && e !== null && "code" in e && typeof e.code === "string" ? e.code : null;

async function read(bytes: Uint8Array, format?: "pdf" | "csv"): Promise<string> {
  try {
    // ocr is left at its default, "reject": a page that needs OCR is never sent to an outside service.
    return await toMarkdownBytes(bytes, format as never);
  } catch (e) {
    const code = anydocCode(e);
    if (code) throw new UnreadableDocument(code);
    throw e;
  }
}

async function pdf(bytes: Uint8Array): Promise<Markdown> {
  let source: PDFDocument;
  try {
    source = await PDFDocument.load(bytes, { updateMetadata: false });
  } catch {
    // A PDF the splitter cannot open is read whole: its pages are then not told apart.
    return { markdown: await read(bytes, "pdf"), pages: null, unread: [] };
  }
  const count = source.getPageCount();
  const parts: string[] = [];
  const unread: number[] = [];
  for (let i = 0; i < count; i++) {
    const one = await PDFDocument.create();
    const [page] = await one.copyPages(source, [i]);
    one.addPage(page);
    let text = "";
    try {
      text = (await read(await one.save(), "pdf")).trim();
    } catch (e) {
      if (!(e instanceof UnreadableDocument) || (e.code !== "needsOcr" && e.code !== "malformed")) throw e;
      unread.push(i + 1);
    }
    parts.push(`<!-- page ${i + 1} -->\n\n${text}`.trim());
  }
  if (count > 0 && unread.length === count) throw new UnreadableDocument("needsOcr");
  return { markdown: `${parts.join("\n\n")}\n`, pages: count, unread };
}

/** The document's Markdown, from its bytes and the type the store recorded. */
export async function toMarkdown(bytes: Uint8Array, contentType: string): Promise<Markdown> {
  if (contentType === "application/pdf") return pdf(bytes);
  if (contentType.startsWith("image/")) throw new UnreadableDocument("image");
  if (contentType === "text/markdown" || contentType === "text/plain")
    return { markdown: new TextDecoder().decode(bytes), pages: null, unread: [] };
  return { markdown: await read(bytes, contentType === "text/csv" ? "csv" : undefined), pages: null, unread: [] };
}
