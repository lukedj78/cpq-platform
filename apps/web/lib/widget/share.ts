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

/**
 * The choices a shared link carries, kept to the product's own attributes: empty for a link that can't be read. A
 * choice the version no longer has is shown as the engine shows any other (a conflict to settle), never trusted.
 */
export function sharedSelections(token: string | undefined, document: DraftDocument): Selections {
  if (!token || token.length > 8000) return {};
  try {
    const text = atob(token.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(text, (ch) => ch.charCodeAt(0));
    const parsed = SelectionsSchema.safeParse(JSON.parse(new TextDecoder().decode(bytes)));
    if (!parsed.success) return {};
    const ids = new Set(document.model.attributes.map((a) => a.id));
    return Object.fromEntries(Object.entries(parsed.data).filter(([id]) => ids.has(id))) as Selections;
  } catch {
    return {};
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
