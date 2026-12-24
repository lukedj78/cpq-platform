// Board B9: a link back in, only for an account that exists, used once, and never around the operators' passkey rule.
import { schema } from "@cpq-platform/db";
import { eq } from "drizzle-orm";
import { beforeAll, expect, it, vi } from "vitest";
import { securityDefaults } from "../src/security.ts";
import { createAuth } from "../src/server.ts";
import { code, signedIn } from "./signed-in.ts";

let on: Awaited<ReturnType<typeof signedIn>>;
beforeAll(async () => {
  on = await signedIn();
});

/** Asks for a link and gives back what the server would have sent. */
async function ask(email: string, auth = on.auth) {
  const printed = vi.spyOn(console, "info").mockImplementation(() => {});
  const answer = await auth.api.signInMagicLink({ body: { email }, headers: new Headers() });
  const token = /#(\w+)$/.exec(String(printed.mock.calls.at(-1)?.[0] ?? ""))?.[1];
  printed.mockRestore();
  return { answer, token };
}

it("answers the same for an address without an account, and sends nothing", async () => {
  const nobody = await ask("nobody@example.test");
  const someone = await ask("a@example.test");
  expect(nobody.answer).toEqual(someone.answer);
  expect(nobody.token).toBeUndefined();
  expect(someone.token).toBeTruthy();
});

it("signs in once", async () => {
  const { token = "" } = await ask("a@example.test");
  const use = () => on.auth.api.magicLinkVerify({ query: { token }, headers: new Headers() });
  expect((await use()).user.email).toBe("a@example.test");
  await expect(use()).rejects.toMatchObject({ status: "FOUND" });
});

it("is refused to an operator who has a passkey, where the platform asks for it (board P22)", async () => {
  const [person] = await on.db.select().from(schema.user).where(eq(schema.user.email, "a@example.test"));
  const userId = person?.id ?? "";
  await on.db.update(schema.user).set({ role: "platform-owner" }).where(eq(schema.user.id, userId));
  await on.db.insert(schema.passkey).values({
    id: "p1",
    publicKey: "k",
    userId,
    credentialID: "c1",
    counter: 0,
    deviceType: "singleDevice",
    backedUp: false,
  });
  const strict = createAuth(on.db, on.env, { ...securityDefaults, operatorPasskey: true });
  expect(await code(ask("a@example.test", strict))).toBe("PASSKEY_REQUIRED");
});
