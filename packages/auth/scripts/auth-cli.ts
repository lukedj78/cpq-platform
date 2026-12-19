// Config for `auth generate` only (packages/db/src/schema/auth.ts). The CLI reads the plugins
// to know which tables to emit; it never connects, so the database handle is a stub.
import { readEnv } from "@cpq-platform/config";
import type { Db } from "@cpq-platform/db";
import { createAuth } from "../src/server.ts";

export const auth = createAuth({} as Db, readEnv({ BETTER_AUTH_SECRET: "x".repeat(32) }));
