/**
 * Structured logs (F2.8): one JSON line per event, with the request it belongs to, and nothing that identifies a
 * person. Values under a personal or secret key are dropped, email addresses and bearer tokens in free text are
 * masked, query strings never logged. Errors keep their name, a masked message and the first frames of the stack.
 */
export type LogLevel = "info" | "warn" | "error";

const PERSONAL =
  /pass|secret|token|cookie|authorization|api.?key|e-?mail|phone|full.?name|first.?name|last.?name|user.?name|address|^ip$/i;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const BEARER = /\b(Bearer|Basic)\s+[\w.~+/=-]+/gi;
const LONG_SECRET = /\b(?:sk|pk|whsec|cpq)_[\w-]{8,}\b/g;

/** Free text with the email addresses and tokens in it masked. */
export function maskText(text: string) {
  return text.replace(EMAIL, "[email]").replace(BEARER, "$1 [token]").replace(LONG_SECRET, "[secret]");
}

/** A value fit for a log: personal and secret keys dropped, strings masked, depth and length bounded. */
export function scrub(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return maskText(value).slice(0, 2000);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (depth >= 4) return "[…]";
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => scrub(v, depth + 1));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = PERSONAL.test(k) ? "[redacted]" : scrub(v, depth + 1);
    return out;
  }
  return String(value);
}

/** What a log keeps of an error: its name, its message masked, the first frames of its stack, its digest. */
export function errorFields(error: unknown) {
  if (!(error instanceof Error)) return { error: { name: typeof error, message: maskText(String(error)) } };
  const digest = (error as { digest?: unknown }).digest;
  return {
    error: {
      name: error.name,
      message: maskText(error.message),
      stack: error.stack ? maskText(error.stack.split("\n").slice(1, 6).join("\n")) : undefined,
      ...(typeof digest === "string" ? { digest } : {}),
    },
  };
}

/** One log line, as JSON: time, level, message, then the fields scrubbed. */
export function logLine(level: LogLevel, message: string, fields: Record<string, unknown> = {}, now = new Date()) {
  return JSON.stringify({ time: now.toISOString(), level, message: maskText(message), ...(scrub(fields) as object) });
}

export function log(level: LogLevel, message: string, fields: Record<string, unknown> = {}) {
  const line = logLine(level, message, fields);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

/** The request's id: the one the edge gave it (x-request-id, Vercel's x-vercel-id), else a new one. */
export function requestIdOf(headers: Record<string, string | string[] | undefined> | Headers) {
  const get = (k: string) => {
    const v = headers instanceof Headers ? headers.get(k) : headers[k];
    return Array.isArray(v) ? v[0] : (v ?? undefined);
  };
  return get("x-request-id") ?? get("x-vercel-id") ?? crypto.randomUUID();
}
