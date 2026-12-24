import "server-only";
import { createAuth } from "@cpq-platform/auth";
import { readEnv } from "@cpq-platform/config";
import { platformSettingsService } from "@cpq-platform/services";
import { getDb } from "./db";
import { authNews } from "./notice-mails";

let instance: ReturnType<typeof createAuth> | undefined;

/** One auth instance per server process, created on first use so `next build` never opens the database. */
export function getAuth() {
  if (!instance) instance = createAuth(getDb(), readEnv(), undefined, undefined, authNews(getDb));
  return instance;
}

const bySettings = new Map<string, ReturnType<typeof createAuth>>();

/**
 * The auth instance that answers /api/auth requests (sign-in, codes, invitations): built with boards P22 and P23's
 * saved settings, read on every request so a change in the console holds from the next one.
 */
export async function getRequestAuth() {
  const [security, email] = await Promise.all([
    platformSettingsService.securityForAuth(getDb()),
    platformSettingsService.emailForAuth(getDb()),
  ]);
  const key = JSON.stringify([security, email]);
  let auth = bySettings.get(key);
  if (!auth) {
    auth = createAuth(getDb(), readEnv(), security, email, authNews(getDb));
    bySettings.clear();
    bySettings.set(key, auth);
  }
  return auth;
}
