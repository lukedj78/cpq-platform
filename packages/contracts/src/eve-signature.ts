import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * How eve's tools speak to the app (app/api/eve/tools): the agent holds no database connection, so each tool call
 * is a request to the app, signed with the secret the two share (EVE_APP_SECRET). The body names the person the
 * session belongs to; the app checks the signature, then reads that person's role itself.
 */
export const SIGNATURE_HEADER = "x-eve-signature";

/** How long a signed call stays good: enough for a slow network, too little to replay one later. */
export const SIGNATURE_WINDOW_SECONDS = 60;

export function sign(secret: string, body: string, now = Date.now()): string {
  const t = Math.floor(now / 1000);
  return `t=${t},s=${mac(secret, t, body)}`;
}

/** Whether `header` signs `body` with `secret`, within the window. */
export function verify(secret: string, body: string, header: string | null, now = Date.now()): boolean {
  if (!secret || !header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=", 2) as [string, string]));
  const t = Number(parts.t);
  if (!Number.isInteger(t) || Math.abs(now / 1000 - t) > SIGNATURE_WINDOW_SECONDS) return false;
  const expected = Buffer.from(mac(secret, t, body), "hex");
  const given = Buffer.from(parts.s ?? "", "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

function mac(secret: string, t: number, body: string) {
  return createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
}
