/** What happened that an email may tell (see notice-mails.ts): mostly the ids only, read again once the change is committed. */
export type NoticeEvent =
  | { kind: "review_requested"; draftId: string }
  /** `requestedBy`: who asked for the review, and hears that their version is out. */
  | { kind: "model_published"; versionId: string; requestedBy: string }
  | { kind: "webhook_failing"; endpointId: string; deliveryId: string }
  | { kind: "eve_done"; runId: string }
  /** An operator entered an account of the organization: said once the access is open and written in the register. */
  | { kind: "support_access"; reason: string; minutes: number; readOnly: boolean; at: Date }
  /** Someone accepted the invitation to own a tenant. */
  | { kind: "owner_joined"; userId: string };

const listeners = new Set<(organizationId: string, event: NoticeEvent) => void>();

/**
 * Called each time a change has something to tell by email, still inside its transaction: the app sends the email once
 * the response has gone out, whatever the change came through (a page, eve, the MCP, the cron).
 */
export function onNoticeEvent(listener: (organizationId: string, event: NoticeEvent) => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function tellByEmail(organizationId: string, event: NoticeEvent) {
  for (const l of listeners) {
    try {
      l(organizationId, event);
    } catch {
      // An email that can't be sent never undoes the change.
    }
  }
}
