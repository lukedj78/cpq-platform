/**
 * REST API v1 (F6.1) rate limit: a fixed window per key. Kept in this server's memory, so each instance counts its
 * own requests; a limit shared by every instance needs a table (planned with the idempotency keys).
 */

export const RATE_LIMIT = { requests: 120, windowSeconds: 60 } as const;
const windows = new Map<string, { start: number; count: number }>();

export function takeRequest(keyId: string, now = Date.now()) {
  const span = RATE_LIMIT.windowSeconds * 1000;
  let w = windows.get(keyId);
  if (!w || now - w.start >= span) {
    w = { start: now - (now % span), count: 0 };
    windows.set(keyId, w);
    // Forget windows that ended, so the map stays as small as the keys in use.
    if (windows.size > 10_000) for (const [k, v] of windows) if (now - v.start >= span) windows.delete(k);
  }
  w.count++;
  const reset = Math.ceil((w.start + span - now) / 1000);
  return {
    ok: w.count <= RATE_LIMIT.requests,
    headers: {
      "ratelimit-limit": String(RATE_LIMIT.requests),
      "ratelimit-remaining": String(Math.max(0, RATE_LIMIT.requests - w.count)),
      "ratelimit-reset": String(reset),
    },
    reset,
  };
}
