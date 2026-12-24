// A database with every migration and a person signed in on it, for the tests of the auth instance's own rules.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { envSchema } from "@cpq-platform/config";
import { type Db, schema } from "@cpq-platform/db";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { drizzle } from "drizzle-orm/pglite";
import { vi } from "vitest";
import { createAuth } from "../src/server.ts";

const migrations = join(import.meta.dirname, "..", "..", "db", "migrations");

/** The code an auth call is refused with, or "ok". */
export const code = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e) => e.body?.code,
  );

export async function signedIn() {
  const pg = new PGlite({ extensions: { vector } });
  for (const f of readdirSync(migrations)
    .filter((f) => f.endsWith(".sql"))
    .sort())
    await pg.exec(readFileSync(join(migrations, f), "utf8"));
  const db = drizzle(pg, { schema }) as unknown as Db;
  const env = envSchema.parse({ BETTER_AUTH_SECRET: "x".repeat(40), APP_URL: "http://localhost:3000" });
  const auth = createAuth(db, env);
  const printed = vi.spyOn(console, "info").mockImplementation(() => {});
  await auth.api.sendVerificationOTP({ body: { email: "a@example.test", type: "sign-in" } });
  const otp = /: (\d{6})$/.exec(String(printed.mock.calls.at(-1)?.[0]))?.[1] ?? "";
  printed.mockRestore();
  const answer = await auth.api.signInEmailOTP({ body: { email: "a@example.test", otp }, returnHeaders: true });
  const headers = new Headers({
    cookie: answer.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; "),
  });
  return { db, env, auth, headers };
}
