"use server";

import { deliverOrganization, ServiceError, webhookService } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { errorFields, log } from "@/lib/server/log";

export type WebhookActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; code: ServiceError["code"]; field?: string };

async function run<T>(fn: () => Promise<T>): Promise<WebhookActionResult<T>> {
  try {
    const data = await fn();
    revalidatePath("/[locale]/app/settings/webhooks", "page");
    revalidatePath("/[locale]/app/settings/webhooks/[id]", "page");
    return { ok: true, data };
  } catch (e) {
    if (e instanceof ServiceError)
      return { ok: false, code: e.code, field: (e.details as { field?: string } | undefined)?.field };
    throw e;
  }
}

/** Sends what is due once the response has gone out: the test event, or the deliveries just retried. */
function sendSoon(organizationId: string) {
  after(() =>
    deliverOrganization(getDb(), organizationId).catch((e) =>
      log("error", "webhook delivery failed", { organizationId, ...errorFields(e) }),
    ),
  );
}

/** C6 "Nuovo endpoint": the secret comes back once, for the dialog that shows it (C6 S). */
export async function createWebhookAction(input: { url: string; description: string; events: string[] }) {
  return run(async () => {
    const created = await webhookService.create(getDb(), await requireServiceContext(), input);
    return {
      id: created.endpoint.id,
      name: input.description.trim(),
      secret: created.secret,
      events: created.endpoint.events,
    };
  });
}

/** C6 "Prova": a webhook.test event to this endpoint. */
export async function testWebhookAction(id: string) {
  return run(async () => {
    const ctx = await requireServiceContext();
    await webhookService.test(getDb(), ctx, id);
    sendSoon(ctx.organizationId);
    return undefined;
  });
}

/** C6 Er "Riprova ora": the endpoint's deliveries that did not go through, due now. */
export async function retryWebhookAction(id: string) {
  return run(async () => {
    const ctx = await requireServiceContext();
    const n = await webhookService.retry(getDb(), ctx, id);
    sendSoon(ctx.organizationId);
    return n;
  });
}

/** C28 "Riprova ora": sent before the answer comes back, so the page shows how it went. */
export async function retryDeliveryAction(id: string) {
  return run(async () => {
    const ctx = await requireServiceContext();
    await webhookService.retryDelivery(getDb(), ctx, id);
    await deliverOrganization(getDb(), ctx.organizationId, { delivery: id }).catch((e) =>
      log("error", "webhook delivery failed", { organizationId: ctx.organizationId, ...errorFields(e) }),
    );
    return undefined;
  });
}
