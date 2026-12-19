import "server-only";
import { createAuth } from "@cpq-platform/auth";
import { readEnv } from "@cpq-platform/config";
import { getDb } from "./db";

let instance: ReturnType<typeof createAuth> | undefined;

/** One auth instance per server process, created on first use so `next build` never opens the database. */
export function getAuth() {
  if (!instance) instance = createAuth(getDb(), readEnv());
  return instance;
}
