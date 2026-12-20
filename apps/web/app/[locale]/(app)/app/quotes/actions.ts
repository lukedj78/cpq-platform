"use server";

import { quoteService, ServiceError } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getAuth } from "@/lib/server/auth";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { flushWebhooks } from "@/lib/server/webhooks";

export type CreateQuoteResult =
  { ok: true; id: string; code: string } | { ok: false; code: ServiceError["code"]; message: string; status?: string };

/** Issues a quote from a saved configuration, priced today, in the name of the active organization. */
export async function createQuoteAction(configurationId: string): Promise<CreateQuoteResult> {
  try {
    const ctx = await requireServiceContext();
    const org = await getAuth().api.getFullOrganization({ headers: await headers() });
    const created = await quoteService.create(getDb(), ctx, {
      configurationId,
      date: new Date().toISOString().slice(0, 10),
      issuer: { name: org?.name ?? "" },
    });
    flushWebhooks(ctx.organizationId);
    revalidatePath("/[locale]/app/quotes", "layout");
    return { ok: true, ...created };
  } catch (e) {
    if (e instanceof ServiceError)
      return { ok: false, code: e.code, message: e.message, status: (e.details as { status?: string })?.status };
    throw e;
  }
}
