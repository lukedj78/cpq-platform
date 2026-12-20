"use server";

import type { SecuritySettings } from "@cpq-platform/auth/security";
import { type GeneralSettings, platformSettingsService, ServiceError } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";

export type SaveResult =
  { ok: true; updatedAt: string; updatedByName: string | null } | { ok: false; field: string | null };

async function save(section: "general" | "security", values: Record<string, unknown>): Promise<SaveResult> {
  const ctx = await getPlatformContext();
  try {
    const saved = await platformSettingsService.update(getDb(), ctx, section, values);
    revalidatePath("/[locale]/platform/settings", "layout");
    return { ok: true, updatedAt: saved.updatedAt?.toISOString() ?? "", updatedByName: saved.updatedByName };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, field: e.code === "invalid" ? e.message : null };
    throw e;
  }
}

/** Board P21 "Salva": the general section. Returns the wrong field when one is. */
export async function saveGeneralAction(values: GeneralSettings): Promise<SaveResult> {
  return save("general", { ...values });
}

/** Board P22 "Salva": access and security, used by sign-in from the next request. */
export async function saveSecurityAction(values: SecuritySettings): Promise<SaveResult> {
  return save("security", { ...values });
}
