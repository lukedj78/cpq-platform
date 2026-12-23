/**
 * Browser errors (F2.8.1): what the page sends when something breaks in it, and what the server keeps. No personal data:
 * the error's name and message (masked again on the server), the first frames of its stack, and the page as a pattern,
 * its ids and tokens taken out of the path, never its query or hash.
 */
export interface ClientErrorReport {
  kind: "error" | "unhandledrejection";
  name: string;
  message: string;
  stack?: string;
  page: string;
}

/** The most a page sends in one load: a loop that throws stops being reported after this. */
export const MAX_REPORTS_PER_PAGE = 5;
/** The most a report may weigh, in bytes; a bigger body is refused unread. */
export const MAX_REPORT_BYTES = 4096;

/** `/it/app/quotes/3f9c…/edit?x=1` → `/it/app/quotes/:id/edit`: segments with four digits or more, all-digit or long ones, are ids. */
export function pagePattern(path: string): string {
  const bare = path.split(/[?#]/)[0] ?? "";
  const segments = bare
    .split("/")
    .slice(0, 12)
    .map((s) => (s.length > 24 || (s.match(/\d/g)?.length ?? 0) >= 4 || /^\d+$/.test(s) ? ":id" : s.slice(0, 40)));
  return segments.join("/") || "/";
}

/** A report read from an untrusted body: the known fields, as strings of bounded length, or null. */
export function readReport(body: unknown): ClientErrorReport | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  const kind = b.kind === "unhandledrejection" ? "unhandledrejection" : b.kind === "error" ? "error" : null;
  if (!kind) return null;
  const stack = text(b.stack, 1200);
  return {
    kind,
    name: text(b.name, 80) || "Error",
    message: text(b.message, 500),
    ...(stack ? { stack: stack.split("\n").slice(0, 6).join("\n") } : {}),
    page: pagePattern(text(b.page, 300)),
  };
}
