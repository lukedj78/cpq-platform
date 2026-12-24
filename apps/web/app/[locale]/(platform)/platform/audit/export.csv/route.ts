import { platformAuditService, ServiceError } from "@cpq-platform/services";
import { csvCell, csvResponse } from "@/lib/csv";
import { getDb } from "@/lib/server/db";
import { requirePlatformContext } from "@/lib/server/platform";

const MAX_ROWS = 10_000;

/** Board P8's «Esporta»: the whole register, newest first, every field as stored. */
export async function GET() {
  try {
    const ctx = await requirePlatformContext();
    const lines = ["at,actor_id,actor,action,organization_id,organization,target_user_id,reason,details"];
    let before: string | undefined;
    do {
      const page = await platformAuditService.list(getDb(), ctx, { limit: 200, before, exporting: true });
      for (const r of page.rows)
        lines.push(
          [
            r.at.toISOString(),
            r.actorId,
            r.actorName,
            r.action,
            r.organizationId,
            r.organizationName,
            r.targetUserId,
            r.reason,
            r.details,
          ]
            .map(csvCell)
            .join(","),
        );
      before = page.next ?? undefined;
    } while (before && lines.length <= MAX_ROWS);
    return csvResponse(lines, "platform-audit");
  } catch (e) {
    if (e instanceof ServiceError) return new Response(null, { status: e.code === "forbidden" ? 403 : 404 });
    throw e;
  }
}
