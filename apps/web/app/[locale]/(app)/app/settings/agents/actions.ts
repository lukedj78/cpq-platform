"use server";

import { agentAccessService, ServiceError } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

/** «Revoca» on an authorized agent (F6.3.6): its access stops from its next call. */
export async function revokeAgentAction(id: string): Promise<{ ok: true } | { ok: false; code: ServiceError["code"] }> {
  try {
    await agentAccessService.revoke(getDb(), await requireServiceContext(), id);
    revalidatePath("/[locale]/app/settings/agents", "page");
    return { ok: true };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, code: e.code };
    throw e;
  }
}
