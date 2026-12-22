/**
 * Webhook verification for receivers: the Standard Webhooks scheme the platform signs with
 * (https://www.standardwebhooks.com). Web Crypto only, so it runs in Node 20+, Deno, Bun, edge workers and browsers.
 */

export interface WebhookHeaders {
  "webhook-id": string | null | undefined;
  "webhook-timestamp": string | null | undefined;
  "webhook-signature": string | null | undefined;
}

/** What every event carries; `data` is the event's own snapshot (see docs/integrations/webhooks.md). */
export interface WebhookEvent<T = Record<string, unknown>> {
  id: string;
  type: "request.created" | "quote.created" | "quote.accepted" | "model.published" | "webhook.test";
  /** When the event happened, ISO 8601. */
  timestamp: string;
  data: T;
}

export class WebhookVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WebhookVerificationError";
  }
}

const enc = new TextEncoder();

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function toBase64(bytes: ArrayBuffer): string {
  let bin = "";
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
  return btoa(bin);
}

/** Constant-time comparison of two strings of the same length. */
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** `v1,<base64 HMAC-SHA256 of "<id>.<timestamp>.<body>">` with the endpoint's `whsec_…` secret. */
export async function signWebhook(secret: string, id: string, timestamp: number, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    fromBase64(secret.replace(/^whsec_/, "")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(`${id}.${timestamp}.${body}`));
  return `v1,${toBase64(mac)}`;
}

/** The headers from a Fetch `Headers`, a Node `IncomingHttpHeaders` or a plain object. */
function read(headers: Headers | Record<string, string | string[] | undefined>, name: string): string | null {
  if (typeof (headers as Headers).get === "function") return (headers as Headers).get(name);
  const v = (headers as Record<string, string | string[] | undefined>)[name];
  return Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
}

/**
 * Checks a delivery and returns its event. Pass the body exactly as received (the raw text, before any JSON
 * parsing). Throws `WebhookVerificationError` when a header is missing, the timestamp is more than
 * `toleranceSeconds` away from now (a replay), or no signature matches.
 */
export async function verifyWebhook<T = Record<string, unknown>>(
  secret: string,
  headers: Headers | Record<string, string | string[] | undefined>,
  body: string,
  o: { toleranceSeconds?: number; now?: Date } = {},
): Promise<WebhookEvent<T>> {
  const id = read(headers, "webhook-id");
  const ts = read(headers, "webhook-timestamp");
  const signatures = read(headers, "webhook-signature");
  if (!id || !ts || !signatures) throw new WebhookVerificationError("missing webhook headers");
  const timestamp = Number(ts);
  const now = (o.now ?? new Date()).getTime() / 1000;
  if (!Number.isInteger(timestamp) || Math.abs(now - timestamp) > (o.toleranceSeconds ?? 300))
    throw new WebhookVerificationError("timestamp outside the tolerance");
  const expected = await signWebhook(secret, id, timestamp, body);
  if (!signatures.split(" ").some((s) => same(s, expected)))
    throw new WebhookVerificationError("no matching signature");
  return JSON.parse(body) as WebhookEvent<T>;
}
