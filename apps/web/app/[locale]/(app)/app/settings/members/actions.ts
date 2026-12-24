"use server";

import { ServiceError, teamService } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { getImpersonation, requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

export type TransferResult = { ok: true } | { ok: false; field: "confirm" | "general" };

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

/** C27's "Trasferisci". The owner's own decision: an operator inside their account never takes it. */
export async function transferOwnershipAction(input: {
  memberId: string;
  stay: boolean;
  confirm: string;
}): Promise<TransferResult> {
  try {
    if (await getImpersonation()) return { ok: false, field: "general" };
    await teamService.transfer(getDb(), await requireServiceContext(), input);
  } catch (e) {
    if (e instanceof ServiceError)
      return { ok: false, field: (e.details as { field?: string })?.field === "confirm" ? "confirm" : "general" };
    throw e;
  }
  revalidatePath("/[locale]/app", "layout");
  return { ok: true };
}
