import "server-only";
import type { Db } from "@cpq-platform/db";
import { deliverOrganization, onWebhookEvent } from "@cpq-platform/services";
import { after } from "next/server";

/**
 * When a service writes webhook events (F6.4), send the organization's due deliveries once the response has gone
 * out. Retries left over are picked up by the next change or by the cron dispatcher (/api/cron/webhooks).
 */
export function sendWebhooksAfterResponse(getDb: () => Db) {
  onWebhookEvent((organizationId) => {
    try {
      after(async () => {
        try {
          await deliverOrganization(getDb(), organizationId);
        } catch (e) {
          console.error("webhook delivery failed", e);
        }
      });
    } catch {
      // Outside a request (a script, a test): the cron dispatcher sends it.
    }
  });
}
