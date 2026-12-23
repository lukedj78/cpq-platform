import { sql } from "drizzle-orm";
import { getDb } from "@/lib/server/db";
import { errorFields, log } from "@/lib/server/log";

/**
 * Health (F2.8): what the uptime check calls. 200 when the app answers and the database replies, 503 when it does not.
 * Public and anonymous: it says only that, the deployed commit and how long the database took; no data, no tenant.
 */
export async function GET() {
  const started = performance.now();
  const commit = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null;
  try {
    await getDb().execute(sql`select 1`);
    const database = Math.round(performance.now() - started);
    return Response.json({ status: "ok", commit, databaseMs: database }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    log("error", "health check failed", errorFields(e));
    return Response.json({ status: "down", commit }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}

export const dynamic = "force-dynamic";
