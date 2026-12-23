import { type DraftDocument, type Selections, SelectionsSchema } from "@cpq-platform/engine";

/** The query parameter that carries a shared configuration, on the customer's page and on the widget's. */
export const SHARE_PARAM = "cpq";

/**
 * A configuration as a link carries it (F6.8.6): the choices themselves, as base64url JSON. Nothing is stored to share
 * it and nobody else's configuration can be reached through it; the engine checks the choices again when it opens.
 */
export function shareToken(selections: Selections): string {
  const bytes = new TextEncoder().encode(JSON.stringify(selections));
  let text = "";
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

type Attribute = DraftDocument["model"]["attributes"][number];

/** Whether a value is one this version's attribute can take: an option it still has, a number for a measure. */
function fits(a: Attribute, v: unknown): boolean {
  switch (a.type) {
    case "enum":
      return typeof v === "string" && a.options.some((o) => o.id === v);
    case "multiEnum":
      return Array.isArray(v) && v.every((x) => a.options.some((o) => o.id === x));
    case "boolean":
      return typeof v === "boolean";
    case "string":
      return typeof v === "string";
    default:
      return typeof v === "number" && Number.isFinite(v);
  }
}

/**
 * The choices a shared link carries, kept to what the product's version can still take: empty for a link that can't
 * be read. A choice the version no longer has (an option taken out, an attribute gone) is let go, and `dropped` names
 * the questions it answered, so the customer is told to choose again there rather than left at a dead end.
 */
export function sharedSelections(
  token: string | undefined,
  document: DraftDocument,
): { selections: Selections; dropped: string[] } {
  const none = { selections: {}, dropped: [] };
  if (!token || token.length > 8000) return none;
  try {
    const text = atob(token.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(text, (ch) => ch.charCodeAt(0));
    const parsed = SelectionsSchema.safeParse(JSON.parse(new TextDecoder().decode(bytes)));
    if (!parsed.success) return none;
    const attrs = new Map(document.model.attributes.map((a) => [a.id, a]));
    const selections: Selections = {};
    const dropped: string[] = [];
    for (const [id, v] of Object.entries(parsed.data)) {
      const a = attrs.get(id);
      if (a && fits(a, v)) selections[id] = v;
      else if (a) dropped.push(a.label ?? a.id);
    }
    return { selections, dropped };
  } catch {
    return none;
  }
}

/**
 * The link to share: the customer's own page around the widget when widget.js told the widget where it is and that
 * page is on a domain the organization allowed, the widget's own page otherwise.
 */
export function shareLink(token: string, page: string | null, widgetPage: string): string {
  const url = new URL(page ?? widgetPage);
  url.searchParams.delete("page");
  url.searchParams.set(SHARE_PARAM, token);
  return url.toString();
}

/** The customer's page widget.js named, if it is on one of the organization's domains (`frameAncestors`). */
export function allowedPage(page: string | undefined, origins: readonly string[]): string | null {
  if (!page) return null;
  try {
    const url = new URL(page);
    if (!origins.includes(url.origin)) return null;
    url.searchParams.delete(SHARE_PARAM);
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Board H8: the widget asked for inside a site its organization did not allow. Browsers say the frame is an
 * iframe (`Sec-Fetch-Dest`) and, by default, which site holds it (`Referer`, at least its origin). Then the page
 * explains, instead of the browser's blank refusal. Without a Referer nothing is known: the frame rule refuses it.
 */
export function blockedFrame(
  headers: { get(name: string): string | null },
  self: string,
  origins: readonly string[],
): boolean {
  if (headers.get("sec-fetch-dest") !== "iframe") return false;
  const referer = headers.get("referer");
  if (!referer) return false;
  try {
    const origin = new URL(referer).origin;
    return origin !== self && !origins.includes(origin);
  } catch {
    return false;
  }
}
