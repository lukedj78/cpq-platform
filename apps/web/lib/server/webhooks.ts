import "server-only";
import { deliverOrganization } from "@cpq-platform/services";
import { after } from "next/server";
import { getDb } from "./db";

/**
 * After a change that may have written webhook events (F6.4), send the organization's due deliveries once the
 * response has gone out. Retries left over are picked up by the next change or by the cron dispatcher.
 */
export function flushWebhooks(organizationId: string) {
  after(async () => {
    try {
      await deliverOrganization(getDb(), organizationId);
    } catch (e) {
      console.error("webhook delivery failed", e);
    }
  });
}
