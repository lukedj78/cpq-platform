import { auditService, ServiceError } from "@cpq-platform/services";
import { auditFilter } from "@/lib/audit-text";
import { csvCell, csvResponse } from "@/lib/csv";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

const MAX_ROWS = 10_000;

/** Board C7's "Esporta CSV": the entries the filters select, newest first, every field as stored. */
export async function GET(req: Request) {
  const filter = auditFilter(Object.fromEntries(new URL(req.url).searchParams));
  try {
    const ctx = await requireServiceContext();
    const db = getDb();
    const lines = ["at,actor_id,channel,action,subject_type,subject_id,subject_label,details"];
    let before: string | undefined;
    let total = 0;
    do {
      const page = await auditService.list(db, ctx, {
        ...filter,
        days: filter.days || undefined,
        limit: 200,
        before,
      });
      for (const r of page.rows)
        lines.push(
          [r.at.toISOString(), r.actorId, r.channel, r.action, r.subjectType, r.subjectId, r.subjectLabel, r.details]
            .map(csvCell)
            .join(","),
        );
      total += page.rows.length;
      before = page.next ?? undefined;
    } while (before && total < MAX_ROWS);
    return csvResponse(lines, "audit");
  } catch (e) {
    if (e instanceof ServiceError) return new Response(null, { status: e.code === "forbidden" ? 403 : 404 });
    throw e;
  }
}
