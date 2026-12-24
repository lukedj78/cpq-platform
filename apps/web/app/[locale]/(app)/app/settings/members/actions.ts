"use server";

import { ServiceError, teamService } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

/** C25's "Chiudi tutte le sessioni". */
export async function closeSessionsAction(memberId: string): Promise<{ ok: boolean }> {
  try {
    await teamService.closeSessions(getDb(), await requireServiceContext(), memberId);
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false };
    throw e;
  }
  revalidatePath("/[locale]/app/settings/members", "layout");
  return { ok: true };
}
