// Board P22: the auth instance built with the platform's access settings enforces them on sign-in.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { envSchema } from "@cpq-platform/config";
import { type Db, schema } from "@cpq-platform/db";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { drizzle } from "drizzle-orm/pglite";
import { describe, expect, it, vi } from "vitest";
import { type SecuritySettings, securityDefaults } from "../src/security.ts";
import { createAuth } from "../src/server.ts";

const migrations = join(import.meta.dirname, "..", "..", "db", "migrations");

async function setup(security: Partial<SecuritySettings>) {
  const pg = new PGlite({ extensions: { vector } });
  for (const f of readdirSync(migrations)
    .filter((f) => f.endsWith(".sql"))
    .sort())
    await pg.exec(readFileSync(join(migrations, f), "utf8"));
  await pg.exec("set role app_rls");
  const db = drizzle(pg, { schema }) as unknown as Db;
  const env = envSchema.parse({ BETTER_AUTH_SECRET: "x".repeat(40), APP_URL: "http://localhost:3000" });
  return { db, auth: createAuth(db, env, { ...securityDefaults, ...security }) };
}

/** Sends a sign-in code and signs in with it; the code is printed because no email service is set up. */
async function signIn(auth: Awaited<ReturnType<typeof setup>>["auth"], email: string) {
  const printed = vi.spyOn(console, "info").mockImplementation(() => {});
  try {
    await auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } });
    const otp = /: (\d{6})$/.exec(String(printed.mock.calls.at(-1)?.[0]))?.[1] ?? "";
    return await auth.api.signInEmailOTP({ body: { email, otp } });
  } finally {
    printed.mockRestore();
  }
}

const code = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e: { body?: { code?: string } }) => e.body?.code ?? String(e),
  );

describe("access settings on sign-in (P22)", () => {
  it("lets anyone in by default", async () => {
    const { auth } = await setup({});
    expect(await code(signIn(auth, "nuova@example.test"))).toBe("ok");
  });

  it("gives a new account only to invited people when sign-up is by invitation", async () => {
    const { auth, db } = await setup({ signUp: "invite" });
    expect(await code(signIn(auth, "sconosciuta@example.test"))).toBe("SIGN_UP_CLOSED");
    await db.insert(schema.user).values({ id: "u-inv", name: "inv", email: "inv@example.test" });
    await db.insert(schema.organization).values({ id: "org-a", name: "A", slug: "a", createdAt: new Date() });
    await db.insert(schema.invitation).values({
      id: "i1",
      organizationId: "org-a",
      email: "Invitata@example.test",
      role: "member",
      status: "pending",
      expiresAt: new Date(Date.now() + 86_400_000),
      inviterId: "u-inv",
    });
    expect(await code(signIn(auth, "invitata@example.test"))).toBe("ok");
  });

  it("lets in the listed domains only", async () => {
    const { auth } = await setup({ signUp: "domains", domains: ["serramenti.example"] });
    expect(await code(signIn(auth, "anna@serramenti.example"))).toBe("ok");
    expect(await code(signIn(auth, "anna@altro.example"))).toBe("SIGN_UP_CLOSED");
  });

  it("refuses the email code to an operator who has a passkey", async () => {
    const { auth, db } = await setup({ operatorPasskey: true });
    await db.insert(schema.user).values([
      { id: "op", name: "op", email: "op@example.test", role: "support" },
      { id: "op2", name: "op2", email: "op2@example.test", role: "support" },
    ]);
    await db.insert(schema.passkey).values({
      id: "pk",
      userId: "op",
      publicKey: "k",
      credentialID: "c",
      counter: 0,
      deviceType: "singleDevice",
      backedUp: false,
    });
    expect(await code(signIn(auth, "op@example.test"))).toBe("PASSKEY_REQUIRED");
    // Without a passkey yet, the code still works, so nobody is locked out.
    expect(await code(signIn(auth, "op2@example.test"))).toBe("ok");
  });

  it("ends a session after the chosen days", async () => {
    const { auth, db } = await setup({ sessionDays: 1 });
    await signIn(auth, "breve@example.test");
    const [session] = await db.select().from(schema.session);
    const left = (session?.expiresAt.getTime() ?? 0) - Date.now();
    expect(left).toBeGreaterThan(23 * 3_600_000);
    expect(left).toBeLessThanOrEqual(24 * 3_600_000);
  });
});
