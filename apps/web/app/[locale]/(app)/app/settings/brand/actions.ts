"use server";

import { type BrandSettings, brandService, ServiceError } from "@cpq-platform/services";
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
