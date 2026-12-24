// Board C9: an organization's old addresses stay its own, and its data change only in the app's settings.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { envSchema } from "@cpq-platform/config";
import { type Db, schema } from "@cpq-platform/db";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { drizzle } from "drizzle-orm/pglite";
import { expect, it, vi } from "vitest";
import { createAuth } from "../src/server.ts";

const migrations = join(import.meta.dirname, "..", "..", "db", "migrations");
const code = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e) => e.body?.code,
  );

it("refuses an address another organization had, and changes to its data outside the settings", async () => {
  const pg = new PGlite({ extensions: { vector } });
  for (const f of readdirSync(migrations)
    .filter((f) => f.endsWith(".sql"))
    .sort())
    await pg.exec(readFileSync(join(migrations, f), "utf8"));
  const db = drizzle(pg, { schema }) as unknown as Db;
  const env = envSchema.parse({ BETTER_AUTH_SECRET: "x".repeat(40), APP_URL: "http://localhost:3000" });
  const auth = createAuth(db, env);
  await db.insert(schema.organization).values({ id: "b", name: "B", slug: "b-nuovo", createdAt: new Date() });
  await db.insert(schema.organizationSlugs).values({ slug: "b-vecchio", organizationId: "b", changedBy: "u" });

  const printed = vi.spyOn(console, "info").mockImplementation(() => {});
  await auth.api.sendVerificationOTP({ body: { email: "a@example.test", type: "sign-in" } });
  const otp = /: (\d{6})$/.exec(String(printed.mock.calls.at(-1)?.[0]))?.[1] ?? "";
  printed.mockRestore();
  const signedIn = await auth.api.signInEmailOTP({ body: { email: "a@example.test", otp }, returnHeaders: true });
  const headers = new Headers({
    cookie: signedIn.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; "),
  });

  const create = (slug: string) => auth.api.createOrganization({ body: { name: "A", slug }, headers });
  expect(await code(create("b-vecchio"))).toBe("ORGANIZATION_ALREADY_EXISTS");
  expect(await code(create("b-nuovo"))).toMatch(/^ORGANIZATION_.*ALREADY/);
  const a = await create("a");
  expect(
    await code(
      auth.api.updateOrganization({ body: { organizationId: a?.id ?? "", data: { slug: "b-vecchio" } }, headers }),
    ),
  ).toBe("USE_SETTINGS");
});
