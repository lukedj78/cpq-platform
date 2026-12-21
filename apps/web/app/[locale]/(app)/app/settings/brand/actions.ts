"use server";

import { type BrandLogo, type BrandSettings, brandLogos, brandService, ServiceError } from "@cpq-platform/services";
import { put } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

export type SaveBrandResult =
  { ok: true; brand: BrandSettings } | { ok: false; code: ServiceError["code"]; field?: string; ratio?: number };

/** C38's "Salva e pubblica": the brand is checked again on the server (a primary that can't carry white text). */
export async function saveBrandAction(input: BrandSettings): Promise<SaveBrandResult> {
  try {
    const brand = await brandService.update(getDb(), await requireServiceContext(), input);
    revalidatePath("/[locale]/app", "layout");
    return { ok: true, brand };
  } catch (e) {
    if (e instanceof ServiceError) {
      const details = e.details as { field?: string; ratio?: number } | undefined;
      return { ok: false, code: e.code, field: details?.field, ratio: details?.ratio };
    }
    throw e;
  }
}

/** What a logo may be: a PNG, a WebP or an SVG, up to 1 MB (board C38: "SVG o PNG"). */
const LOGO_MAX_BYTES = 1024 * 1024;
const LOGO_TYPES: Record<string, string> = { "image/png": "png", "image/webp": "webp", "image/svg+xml": "svg" };

/** The file is what it says: PNG and WebP by their first bytes, an SVG by its root and with no script in it. */
function looksRight(type: string, bytes: Uint8Array): boolean {
  if (type === "image/png") return [0x89, 0x50, 0x4e, 0x47].every((b, i) => bytes[i] === b);
  if (type === "image/webp")
    return (
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    );
  const text = new TextDecoder().decode(bytes);
  return /<svg[\s>]/i.test(text) && !/<script|javascript:|\son\w+\s*=|<foreignObject/i.test(text);
}

export type UploadLogoResult =
  | { ok: true; brand: BrandSettings }
  | { ok: false; code: ServiceError["code"] | "too_big" | "wrong_type" | "no_store" };

/**
 * C38's "Sostituisci": the picture goes to the file store (Vercel Blob, public, under the organization's folder) and
 * its address into the brand. Who may change the brand is checked before anything is stored.
 */
export async function uploadLogoAction(form: FormData): Promise<UploadLogoResult> {
  const which = String(form.get("which")) as BrandLogo;
  const file = form.get("file");
  try {
    const ctx = await requireServiceContext();
    const db = getDb();
    await brandService.read(db, ctx);
    if (!brandLogos.includes(which) || !(file instanceof File)) return { ok: false, code: "invalid" };
    const ext = LOGO_TYPES[file.type];
    if (!ext) return { ok: false, code: "wrong_type" };
    if (file.size > LOGO_MAX_BYTES) return { ok: false, code: "too_big" };
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!looksRight(file.type, bytes)) return { ok: false, code: "wrong_type" };
    if (!process.env.BLOB_READ_WRITE_TOKEN) return { ok: false, code: "no_store" };
    const blob = await put(`brand/${ctx.organizationId}/${which}.${ext}`, Buffer.from(bytes), {
      access: "public",
      addRandomSuffix: true,
      contentType: file.type,
    });
    const brand = await brandService.setLogo(db, ctx, which, blob.url);
    revalidatePath("/[locale]/app", "layout");
    return { ok: true, brand };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, code: e.code };
    throw e;
  }
}
