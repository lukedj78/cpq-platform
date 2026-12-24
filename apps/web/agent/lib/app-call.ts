import { SIGNATURE_HEADER, sign } from "@cpq-platform/contracts";

/** The person a session belongs to, as the channel recorded them (lib/principal.ts). */
export interface Caller {
  userId: string;
  organizationId: string;
}

/** The session's caller, or null for a session nobody signed in to (eve dev, a schedule). */
export function callerOf(auth: { principalId?: string; attributes?: Record<string, unknown> } | null | undefined) {
  const organizationId = auth?.attributes?.organizationId;
  if (!auth?.principalId || typeof organizationId !== "string") return null;
  return { userId: auth.principalId, organizationId } satisfies Caller;
}

/** What the app answers: the tool's result, or why it refused. */
export type AppAnswer<T> = { ok: true; result: T } | { ok: false; code: string; message: string };

/** One tool call to the app, signed, on behalf of the session's person. */
export async function callApp<T>(
  tool: string,
  caller: Caller,
  input: unknown,
  env: Record<string, string | undefined> = process.env,
  fetcher: typeof fetch = fetch,
  /** eve's session: the app groups a conversation's changes by it (board F9). */
  session?: string,
): Promise<AppAnswer<T>> {
  const origin = env.APP_URL;
  const secret = env.EVE_APP_SECRET;
  if (!origin || !secret) throw new Error("APP_URL and EVE_APP_SECRET are needed for eve to reach the app");
  const body = JSON.stringify(session ? { caller, input, session } : { caller, input });
  const res = await fetcher(new URL(`/api/eve/tools/${tool}`, origin), {
    method: "POST",
    headers: { "content-type": "application/json", [SIGNATURE_HEADER]: sign(secret, body) },
    body,
    cache: "no-store",
    redirect: "manual",
  });
  if (res.status >= 500) throw new Error(`the app failed on ${tool} (${res.status})`);
  return (await res.json()) as AppAnswer<T>;
}
