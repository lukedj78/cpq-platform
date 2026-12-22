"use server";

import type { Selections } from "@cpq-platform/engine";
import { configurationService, ServiceError } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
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
