import "server-only";
import { createAuth, type SecuritySettings } from "@cpq-platform/auth";
import { readEnv } from "@cpq-platform/config";
import { platformSettingsService } from "@cpq-platform/services";
import { getDb } from "./db";

let instance: ReturnType<typeof createAuth> | undefined;

/** One auth instance per server process, created on first use so `next build` never opens the database. */
export function getAuth() {
  if (!instance) instance = createAuth(getDb(), readEnv());
  return instance;
}

const bySettings = new Map<string, ReturnType<typeof createAuth>>();

/**
 * The auth instance that answers /api/auth requests (sign-in, codes, invitations): built with board P22's saved
 * access settings, read on every request so a change in the console holds from the next one.
 */
export async function getRequestAuth() {
  const security: SecuritySettings = await platformSettingsService.securityForAuth(getDb());
  const key = JSON.stringify(security);
  let auth = bySettings.get(key);
  if (!auth) {
    auth = createAuth(getDb(), readEnv(), security);
    bySettings.clear();
    bySettings.set(key, auth);
  }
  return auth;
}
