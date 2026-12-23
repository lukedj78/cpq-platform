"use server";

import type { Selections } from "@cpq-platform/engine";
import { type CodeLookup, configurationService, ServiceError } from "@cpq-platform/services";
import { put } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { configurationPicturePath, isPng } from "@/lib/quote/configuration-picture";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

export type SaveResult =
  { ok: true; id: string; code: string } | { ok: false; code: ServiceError["code"]; message: string };

/**
 * Saves the configuration on the version it was made on. The server runs the engine again and
 * stores its status and price; prices use today's date on the server.
 */
export async function saveConfigurationAction(input: {
  versionId: string;
  configurationId?: string;
  /** Who a new one is for (G7's «Nuovo preventivo»). */
  customerId?: string;
  name: string;
  selections: Selections;
}): Promise<SaveResult> {
  try {
    const saved = await configurationService.save(getDb(), await requireServiceContext(), {
      versionId: input.versionId,
      configurationId: input.configurationId,
      customerId: input.customerId,
      date: new Date().toISOString().slice(0, 10),
      input: { name: input.name, selections: input.selections },
    });
    revalidatePath("/[locale]/app/configurations", "layout");
    return { ok: true, id: saved.id, code: saved.code };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, code: e.code, message: e.message };
    throw e;
  }
}

/** At most this many bytes of PNG: a 1200×900 picture of a product is a few hundred KB. */
const PICTURE_MAX_BYTES = 3_000_000;

/**
 * Keeps the picture the 3D took of a saved configuration, for the quote's PDF (F3.10.7). It goes to the file store at
 * a name made of the organization and the configuration (`configurationPicturePath`), replacing the one before: the
 * PDF reads it with `configurationPicture`. Without a file store it is not kept, and the PDF prints without it.
 */
export async function saveConfigurationPictureAction(input: {
  configurationId: string;
  png: string;
}): Promise<{ ok: boolean }> {
  const ctx = await requireServiceContext();
  // Only a configuration this person can see in their organization.
  await configurationService.get(getDb(), ctx, input.configurationId);
  const prefix = "data:image/png;base64,";
  if (!input.png.startsWith(prefix)) return { ok: false };
  const bytes = Buffer.from(input.png.slice(prefix.length), "base64");
  if (bytes.length > PICTURE_MAX_BYTES || !isPng(bytes)) return { ok: false };
  if (!process.env.BLOB_READ_WRITE_TOKEN) return { ok: false };
  await put(configurationPicturePath(ctx.organizationId, input.configurationId), bytes, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    // Saved again, the configuration has a new picture: the copies kept on the way are let go within a minute.
    cacheControlMaxAge: 60,
    contentType: "image/png",
  });
  return { ok: true };
}

export type FoundConfiguration = Omit<CodeLookup, "createdAt"> & { createdAt: string };

/** G14 «Apri da codice»: the configuration a code names, priced today on its version and on the latest. */
export async function findConfigurationAction(
  code: string,
): Promise<{ ok: true; found: FoundConfiguration } | { ok: false; code: ServiceError["code"] }> {
  try {
    const found = await configurationService.byCode(getDb(), await requireServiceContext(), {
      code: code.slice(0, 40),
      date: new Date().toISOString().slice(0, 10),
    });
    return { ok: true, found: { ...found, createdAt: found.createdAt.toISOString() } };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, code: e.code };
    throw e;
  }
}
