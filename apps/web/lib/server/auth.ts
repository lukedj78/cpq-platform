import "server-only";
import { createAuth } from "@cpq-platform/auth";
import { readEnv } from "@cpq-platform/config";
import { createDb } from "@cpq-platform/db";

let instance: ReturnType<typeof createAuth> | undefined;

/** One auth instance per server process, created on first use so `next build` never opens the database. */
export function getAuth() {
  if (!instance) {
    const env = readEnv();
    instance = createAuth(createDb(env.DATABASE_URL), env);
  }
  return instance;
}
