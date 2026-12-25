// F2.2.9: sign-in attempts are counted in the database, so two server instances share the same count.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { envSchema } from "@cpq-platform/config";
import { type Db, schema } from "@cpq-platform/db";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { drizzle } from "drizzle-orm/pglite";
import { describe, expect, it, vi } from "vitest";
import { securityDefaults } from "../src/security.ts";
import { createAuth } from "../src/server.ts";

const migrations = join(import.meta.dirname, "..", "..", "db", "migrations");

/** One server instance on the shared database, with the rate limit on as in production. */
async function instance(db: Db) {
  const env = envSchema.parse({ BETTER_AUTH_SECRET: "x".repeat(40), APP_URL: "http://localhost:3000" });
  const auth = createAuth(db, env, securityDefaults);
  (await auth.$context).rateLimit.enabled = true;
  return auth;
}

const askCode = (auth: Awaited<ReturnType<typeof instance>>, email: string) =>
  auth.handler(
    new Request("http://localhost:3000/api/auth/email-otp/send-verification-otp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        "x-forwarded-for": "203.0.113.7",
      },
      body: JSON.stringify({ email, type: "sign-in" }),
    }),
  );

describe("sign-in attempts in one place (F2.2.9)", () => {
  it("counts the attempts of every instance together", async () => {
    const pg = new PGlite({ extensions: { vector } });
    for (const f of readdirSync(migrations)
      .filter((f) => f.endsWith(".sql"))
      .sort())
      await pg.exec(readFileSync(join(migrations, f), "utf8"));
    await pg.exec("set role app_rls");
    const db = drizzle(pg, { schema }) as unknown as Db;
    const [a, b] = [await instance(db), await instance(db)];
    vi.spyOn(console, "info").mockImplementation(() => {});
    const statuses = [];
    for (const auth of [a, b, a]) statuses.push((await askCode(auth, "chi@example.test")).status);
    // The fourth request in the window goes to the other instance, which still knows about the first three.
    statuses.push((await askCode(b, "chi@example.test")).status);
    expect(statuses).toEqual([200, 200, 200, 429]);
    expect((await db.select().from(schema.rateLimit)).length).toBeGreaterThan(0);
  });
});
