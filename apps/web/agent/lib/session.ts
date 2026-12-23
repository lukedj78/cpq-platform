import type { AppSession, ReadSession, Refusal } from "./principal";

type Answer = { session: AppSession | null } | { refused: Refusal };

/**
 * Who the browser's cookie belongs to, asked of the app itself (app/api/eve/session): the agent holds no database
 * connection and no auth secret of its own, and reads people exactly as the app's pages do.
 */
export function sessionFromApp(appOrigin: () => string | undefined, fetcher: typeof fetch = fetch): ReadSession {
  return async (headers) => {
    const cookie = headers.get("cookie");
    if (!cookie) return null;
    const origin = appOrigin();
    if (!origin) throw new Error("APP_URL is not set: the agent cannot ask the app who is signed in");
    const res = await fetcher(new URL("/api/eve/session", origin), {
      headers: { cookie },
      cache: "no-store",
      redirect: "manual",
    });
    if (!res.ok) throw new Error(`the app could not read the session (${res.status})`);
    const body = (await res.json()) as Answer;
    if ("refused" in body) return { refused: body.refused };
    return body.session;
  };
}
