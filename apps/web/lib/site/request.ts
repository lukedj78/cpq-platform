/** What the public forms ask (boards A2, A10) and what makes an answer valid: the same for the page and the server. */
export const sectors = ["windows", "awnings", "doors", "furniture", "systems", "other"] as const;
export const sizes = ["few", "some", "many"] as const;
export const topics = ["sales", "support", "security"] as const;

export type Topic = (typeof topics)[number];
export type SiteRequestKind = "demo" | "contact";
export type SiteRequestField = "name" | "email" | "company" | "message" | "consent";

export type SiteRequestInput = {
  kind: SiteRequestKind;
  name: string;
  email: string;
  company: string;
  sector: (typeof sectors)[number];
  size: (typeof sizes)[number];
  topic: Topic;
  message: string;
  consent: boolean;
};

export const isTopic = (value: unknown): value is Topic => topics.includes(value as Topic);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const oneOf = <T extends string>(choices: readonly [T, ...T[]], value: unknown): T =>
  choices.find((choice) => choice === value) ?? choices[0];

/** One line, trimmed: what goes in an email's subject can't start another header. */
const line = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

/** What came from the browser, checked field by field: the first wrong one is the error. */
export function parseSiteRequest(
  raw: Record<string, unknown>,
): { ok: true; request: SiteRequestInput } | { ok: false; field: SiteRequestField } {
  const request: SiteRequestInput = {
    kind: raw.kind === "contact" ? "contact" : "demo",
    name: line(raw.name),
    email: line(raw.email),
    company: line(raw.company),
    sector: oneOf(sectors, raw.sector),
    size: oneOf(sizes, raw.size),
    topic: oneOf(topics, raw.topic),
    message: typeof raw.message === "string" ? raw.message.trim() : "",
    consent: raw.consent === true,
  };
  if (!request.name || request.name.length > 200) return { ok: false, field: "name" };
  if (!EMAIL.test(request.email) || request.email.length > 254) return { ok: false, field: "email" };
  if (!request.company || request.company.length > 200) return { ok: false, field: "company" };
  if (request.message.length > 2000) return { ok: false, field: "message" };
  if (!request.consent) return { ok: false, field: "consent" };
  return { ok: true, request };
}

/**
 * At most `max` requests an hour from one address, counted in this server's memory: enough to stop a loop, not a
 * distributed flood, which would need a shared count.
 */
export function hourlyLimit(max: number) {
  const seen = new Map<string, number[]>();
  return (key: string, now = Date.now()): boolean => {
    for (const [k, times] of seen) if (times.every((at) => now - at >= 3_600_000)) seen.delete(k);
    const recent = (seen.get(key) ?? []).filter((at) => now - at < 3_600_000);
    if (recent.length >= max) return false;
    seen.set(key, [...recent, now]);
    return true;
  };
}
