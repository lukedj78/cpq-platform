import { readEnv } from "@cpq-platform/config";
import { deliverDue } from "@cpq-platform/services";
import { getDb } from "@/lib/server/db";

/**
 * Webhook dispatcher (F6.4): every organization's due deliveries, retries included. Called by Vercel Cron with
 * `Authorization: Bearer $CRON_SECRET`; without the secret configured it answers 503 and sends nothing.
 */
export async function GET(request: Request) {
  const secret = readEnv().CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`)
    return Response.json({ error: "unauthorized" }, { status: 401 });
  const result = await deliverDue(getDb());
  return Response.json(result);
}

export const dynamic = "force-dynamic";
export const maxDuration = 60;
