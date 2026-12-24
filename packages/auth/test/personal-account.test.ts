// Board C10: the person changes their own name, passkeys and sessions; an operator inside the account never does.
import { schema } from "@cpq-platform/db";
import { expect, it } from "vitest";
import { code, signedIn } from "./signed-in.ts";

it("keeps the person's name, passkeys and sessions out of an operator's reach, full access included", async () => {
  const { db, auth, headers } = await signedIn();
  const ways = {
    name: () => auth.api.updateUser({ body: { name: "Luca" }, headers }),
    passkey: () => auth.api.generatePasskeyRegistrationOptions({ headers }),
    email: () => auth.api.requestEmailChangeEmailOTP({ body: { newEmail: "nuova@example.test" }, headers }),
    sessions: () => auth.api.revokeOtherSessions({ headers }),
  };
  // A new email without the code sent to the present one is refused; the rest is theirs to do.
  const { email, ...free } = ways;
  await expect(email()).rejects.toThrow("OTP is required");
  for (const way of Object.values(free)) expect(await code(way())).toBe("ok");

  const [opened] = await db.select().from(schema.session);
  await db.update(schema.session).set({ impersonatedBy: "operator" });
  await db.insert(schema.platformAuditLog).values({
    action: "impersonation.start",
    actorId: "operator",
    sessionId: opened?.id,
    details: { mode: "full" },
  });
  for (const way of Object.values(ways)) expect(await code(way())).toBe("PERSONAL_ACCOUNT");
});
