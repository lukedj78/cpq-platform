import { type Caller, callApp } from "./app-call";
import type { OwnKey } from "./model";

/** How long a process keeps an organization's key before asking the app again: a removed key stops within a minute. */
export const OWN_KEY_TTL_MS = 60_000;

type Fetch = (caller: Caller) => Promise<OwnKey | null>;

/** The organization's own key, from the app (the agent keeps no database connection and no key of its own). */
const fromApp: Fetch = async (caller) => {
  const answer = await callApp<OwnKey | null>("model_key", caller, null);
  if (!answer.ok) throw new Error(`the app refused eve's model key: ${answer.code}`);
  return answer.result;
};

/**
 * The organization's own key, kept in this process's memory for {@link OWN_KEY_TTL_MS}: eve asks before every model
 * call. Never in eve's session state (a memo would store it with the session), never logged, one entry per
 * organization, so a key only ever serves the organization it was read for.
 */
export function ownKeys(fetchKey: Fetch = fromApp, now: () => number = Date.now) {
  const cache = new Map<string, { own: OwnKey | null; at: number }>();
  return async (caller: Caller): Promise<OwnKey | null> => {
    const hit = cache.get(caller.organizationId);
    if (hit && now() - hit.at < OWN_KEY_TTL_MS) return hit.own;
    const own = await fetchKey(caller);
    cache.set(caller.organizationId, { own, at: now() });
    return own;
  };
}
