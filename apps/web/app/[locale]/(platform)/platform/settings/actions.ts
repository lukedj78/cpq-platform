"use server";

import { type GeneralSettings, platformSettingsService, ServiceError } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";

/** Board P21 "Salva": the general section. Returns the wrong field when one is. */
export async function saveGeneralAction(
  values: GeneralSettings,
): Promise<{ ok: true; updatedAt: string; updatedByName: string | null } | { ok: false; field: string | null }> {
  const ctx = await getPlatformContext();
  try {
    const saved = await platformSettingsService.updateGeneral(getDb(), ctx, { ...values });
    revalidatePath("/[locale]/platform/settings", "layout");
    return { ok: true, updatedAt: saved.updatedAt?.toISOString() ?? "", updatedByName: saved.updatedByName };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, field: e.code === "invalid" ? e.message : null };
    throw e;
  }
}
