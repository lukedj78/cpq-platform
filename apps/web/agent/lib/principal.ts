import type { AuthFn } from "eve/channels/auth";
import { ForbiddenError } from "eve/channels/auth";

/** The signed-in person as the app knows them: who, in which company, with which role. */
export interface AppSession {
  userId: string;
  organizationId: string;
  role: string;
}

/** Why eve refuses a signed-in person; the client shows the matching message. */
export type Refusal = "no-organization" | "support-access" | "eve-off" | "budget";

/**
 * The app's session, read from the request's cookies. `null` when nobody is signed in (the walk goes on to the next
 * entry); a refusal when someone is, but eve is not for them.
 */
export type ReadSession = (headers: Headers) => Promise<AppSession | { refused: Refusal } | null>;

/**
 * The browser reaches eve on the app's own domain and sends its cookies: the tenant and the role come from the
 * session, never from the request (ADR 0005). Every session eve opens belongs to the person who opened it.
 */
export function appSession(read: ReadSession): AuthFn<Request> {
  return async (request) => {
    const session = await read(request.headers);
    if (!session) return null;
    if ("refused" in session)
      throw new ForbiddenError({ code: session.refused, message: refusalText[session.refused] });
    return {
      authenticator: "app",
      principalId: session.userId,
      principalType: "user",
      attributes: { organizationId: session.organizationId, role: session.role },
    };
  };
}

const refusalText: Record<Refusal, string> = {
  "no-organization": "Choose an organization first.",
  "support-access": "eve is not available during support access.",
  "eve-off": "eve is off for this organization.",
  budget: "eve has spent this month's budget for this organization.",
};
