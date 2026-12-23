"use server";

import { apiKeyService, ServiceError } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

export type ApiKeyActionResult<T = undefined> = { ok: true; data: T } | { ok: false; code: ServiceError["code"] };

async function run<T>(fn: () => Promise<T>): Promise<ApiKeyActionResult<T>> {
  try {
    const data = await fn();
    revalidatePath("/[locale]/app/settings/api-keys", "page");
    return { ok: true, data };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, code: e.code };
    throw e;
  }
}

/** C5 «Nuova chiave»: the key comes back once, for the dialog that shows it. */
export async function createApiKeyAction(input: { name: string; environment: "live" | "test"; scopes: string[] }) {
  return run(async () => {
    const { key, view } = await apiKeyService.create(getDb(), await requireServiceContext(), input);
    return { key, name: view.name, scopes: view.scopes, environment: view.environment };
  });
}

/** C5 row menu «Revoca»: the key stops working from the next request. */
export async function revokeApiKeyAction(id: string) {
  return run(async () => apiKeyService.revoke(getDb(), await requireServiceContext(), id));
}
