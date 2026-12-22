import { head } from "@vercel/blob";

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Whether the bytes start as a PNG does. */
export function isPng(bytes: Uint8Array) {
  return PNG.every((b, i) => bytes[i] === b);
}

/** Where the file store keeps the picture of a saved configuration: one per configuration, replaced when it is saved again. */
export function configurationPicturePath(organizationId: string, configurationId: string) {
  return `configurations/${organizationId}/${configurationId}.png`;
}

/**
 * The picture of the product in 3D taken when the configuration was last saved (F3.10.7), for the quote's PDF: a PNG
 * as `QuotePdf`'s `Image` takes it (`{ data, format: "png" }`). Null when there is none (saved before pictures were
 * kept, saved where 3D can't run, no file store) or it can't be read in time: the PDF prints without it.
 *
 * The picture follows the configuration, so a quote that must keep the product as it was issued copies these bytes
 * when it is issued rather than reading them again later.
 */
export async function configurationPicture(organizationId: string, configurationId: string): Promise<Buffer | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return null;
  try {
    const blob = await head(configurationPicturePath(organizationId, configurationId));
    const res = await fetch(blob.url, { signal: AbortSignal.timeout(3000), cache: "no-store" });
    if (!res.ok) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    return isPng(bytes) ? bytes : null;
  } catch {
    // Not there (BlobNotFoundError), or the store didn't answer.
    return null;
  }
}
