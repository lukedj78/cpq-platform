import { MAX_REPORT_BYTES, readReport } from "@/lib/client-errors";
import { log, maskText, requestIdOf } from "@/lib/server/log";

/**
 * Browser errors (F2.8.1): the page posts what broke, the server writes it as one structured line next to its own errors
 * (Vercel → Logs, level `error`, message «browser error»). Anonymous, answers 204 whatever it gets, keeps nothing else.
 */
export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_REPORT_BYTES) return new Response(null, { status: 204 });
  const raw = await request.text().catch(() => "");
  if (raw.length > MAX_REPORT_BYTES) return new Response(null, { status: 204 });
  let body: unknown = null;
  try {
    body = JSON.parse(raw);
  } catch {}
  const report = readReport(body);
  if (report)
    log("error", "browser error", {
      requestId: requestIdOf(request.headers),
      kind: report.kind,
      page: report.page,
      error: {
        name: report.name,
        message: maskText(report.message),
        ...(report.stack ? { stack: maskText(report.stack) } : {}),
      },
    });
  return new Response(null, { status: 204 });
}
