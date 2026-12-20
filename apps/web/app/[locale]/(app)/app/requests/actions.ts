"use server";

import { ServiceError, type SiteRequestStatus, siteRequestService } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getAuth } from "@/lib/server/auth";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { flushWebhooks } from "@/lib/server/webhooks";

export type RequestActionResult =
  { ok: true; quoteId?: string } | { ok: false; code: ServiceError["code"]; status?: string };

const fail = (e: unknown): RequestActionResult => {
  if (e instanceof ServiceError) return { ok: false, code: e.code, status: (e.details as { status?: string })?.status };
  throw e;
};

/** Archive a request (G8), or bring it back. */
export async function setRequestStatusAction(id: string, status: SiteRequestStatus): Promise<RequestActionResult> {
  try {
    await siteRequestService.setStatus(getDb(), await requireServiceContext(), id, status);
    revalidatePath("/[locale]/app", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** "Crea preventivo" (G8): a quote from the request's configuration, priced today; the request is then handled. */
export async function quoteRequestAction(id: string): Promise<RequestActionResult> {
  try {
    const ctx = await requireServiceContext();
    const org = await getAuth().api.getFullOrganization({ headers: await headers() });
    const quote = await siteRequestService.quote(getDb(), ctx, id, {
      date: new Date().toISOString().slice(0, 10),
      issuer: { name: org?.name ?? "" },
    });
    flushWebhooks(ctx.organizationId);
    revalidatePath("/[locale]/app", "layout");
    return { ok: true, quoteId: quote.id };
  } catch (e) {
    return fail(e);
  }
}
