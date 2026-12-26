"use server";

import { type AiKeyInfo, aiKeysService, platformSettingsService, ServiceError } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

export type AiKeyResult = { ok: true; key: AiKeyInfo | null } | { ok: false; problem: "key" | "noSecret" | "general" };

/**
 * C14's "Salva" with a key typed: the key goes to the server once, is encrypted there and never comes back; the
 * page gets its last four characters. Who may save it is checked by the service.
 */
export async function saveAiKeyAction(key: string): Promise<AiKeyResult> {
  // Board P24: the platform decides whether organizations bring their own key.
  if (!(await platformSettingsService.aiForApp(getDb())).ownKeys) return { ok: false, problem: "general" };
  try {
    const saved = await aiKeysService.set(
      getDb(),
      await requireServiceContext(),
      { provider: "anthropic", key },
      process.env.EVE_KEYS_SECRET,
    );
    revalidatePath("/[locale]/app", "layout");
    return { ok: true, key: saved };
  } catch (e) {
    if (e instanceof ServiceError) {
      const field = (e.details as { field?: string } | undefined)?.field;
      if (field === "key") return { ok: false, problem: "key" };
      if (e.code === "invalid") return { ok: false, problem: "noSecret" };
      return { ok: false, problem: "general" };
    }
    throw e;
  }
}

/** C14's "Salva" with the organization's key turned off: the key is deleted, eve goes back to the platform's model. */
export async function removeAiKeyAction(): Promise<AiKeyResult> {
  try {
    await aiKeysService.remove(getDb(), await requireServiceContext(), { provider: "anthropic" });
    revalidatePath("/[locale]/app", "layout");
    return { ok: true, key: null };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, problem: "general" };
    throw e;
  }
}
