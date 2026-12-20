import { auditService, ServiceError } from "@cpq-platform/services";
import { auditFilter } from "@/lib/audit-text";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

const MAX_ROWS = 10_000;

/** A CSV cell: quoted when it holds a separator, a quote or a line break; formulas neutralised for spreadsheets. */
function cell(v: unknown): string {
  let s = v === null || v === undefined ? "" : typeof v === "string" ? v : JSON.stringify(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r;]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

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
            .map(cell)
            .join(","),
        );
      total += page.rows.length;
      before = page.next ?? undefined;
    } while (before && total < MAX_ROWS);
    return new Response(`${lines.join("\r\n")}\r\n`, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="audit-${new Date().toISOString().slice(0, 10)}.csv"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof ServiceError) return new Response(null, { status: e.code === "forbidden" ? 403 : 404 });
    throw e;
  }
}
