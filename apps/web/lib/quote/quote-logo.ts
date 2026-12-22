import type { QuoteLogo } from "./quote-pdf";

const PNG = [0x89, 0x50, 0x4e, 0x47];

/**
 * The issuer's logo for the quote PDF: only a PNG (the PDF can't draw SVG or WebP), fetched from the file store with a
 * short timeout. Anything else, or a logo that can't be read, gives null and the PDF prints the issuer's name.
 */
export async function quoteLogo(url: string | null | undefined): Promise<QuoteLogo> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000), cache: "force-cache" });
    if (!res.ok) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length > 1_000_000 || !PNG.every((b, i) => bytes[i] === b)) return null;
    return bytes;
  } catch {
    return null;
  }
}
