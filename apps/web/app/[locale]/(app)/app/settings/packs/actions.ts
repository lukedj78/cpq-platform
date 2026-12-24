"use server";

import { organizationPackService, ServiceError } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

async function answer(work: () => Promise<unknown>): Promise<{ ok: boolean }> {
  try {
    await work();
    revalidatePath("/[locale]/app", "layout");
    return { ok: true };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false };
    throw e;
  }
}

/** C20's "Installa" and "Aggiorna": the pack's newest version, with the data tables the organization lacks. */
export async function installPackAction(packId: string) {
  return answer(async () => organizationPackService.install(getDb(), await requireServiceContext(), packId));
}

/** C30's "Disinstalla": its templates are no longer offered; what came from it stays. */
export async function uninstallPackAction(packId: string) {
  return answer(async () => organizationPackService.uninstall(getDb(), await requireServiceContext(), packId));
}
