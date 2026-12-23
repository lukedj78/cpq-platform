import { head, put } from "@vercel/blob";
import { configurationPicture, isPng } from "./configuration-picture";

/** Where a quote position keeps the picture of its product, frozen when the position was added (F3.10.7). */
export function quotePicturePath(organizationId: string, positionId: string) {
  return `quotes/${organizationId}/${positionId}.png`;
}

/**
 * Copies the picture the 3D took of each position's configuration to the position's own name, once: the quote keeps
 * the product as it was when it was issued, even if the configuration is saved again with another picture. A
 * position whose configuration has no picture, or a store that doesn't answer, is left without one.
 */
export async function freezeQuotePictures(
  organizationId: string,
  positions: { id: string; configurationId: string }[],
) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return;
  for (const p of positions) {
    const path = quotePicturePath(organizationId, p.id);
    const kept = await head(path).then(
      () => true,
      () => false,
    );
    if (kept) continue;
    const bytes = await configurationPicture(organizationId, p.configurationId);
    if (!bytes) continue;
    await put(path, bytes, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: false,
      contentType: "image/png",
    }).catch(() => undefined);
  }
}

/** A position's frozen picture as PNG bytes, or null: the PDF then prints without it. */
export async function quotePicture(organizationId: string, positionId: string): Promise<Buffer | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return null;
  try {
    const blob = await head(quotePicturePath(organizationId, positionId));
    const res = await fetch(blob.url, { signal: AbortSignal.timeout(3000), cache: "no-store" });
    if (!res.ok) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    return isPng(bytes) ? bytes : null;
  } catch {
    return null;
  }
}
