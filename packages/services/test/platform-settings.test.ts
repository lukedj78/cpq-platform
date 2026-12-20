// Platform settings (F2.12, board P21): operators with settings:update save them, every change in the register.

import { securityDefaults } from "@cpq-platform/auth/security";
import { schema } from "@cpq-platform/db";
import { emailDefaults } from "@cpq-platform/email/settings";
import { describe, expect, it } from "vitest";
import type { PlatformContext } from "../src/platform.ts";
import { generalDefaults, platformSettingsService as settings } from "../src/platform-settings.ts";
import { setup } from "./harness.ts";

const owner: PlatformContext = { userId: "op-luca", role: "platform-owner" };
const viewer: PlatformContext = { userId: "op-vera", role: "platform-viewer" };
const support: PlatformContext = { userId: "op-anna", role: "support" };

async function seeded() {
  const db = await setup();
  await db.insert(schema.user).values([
    { id: "op-luca", name: "luca", email: "luca@example.test", role: "platform-owner" },
    { id: "op-vera", name: "vera", email: "vera@example.test", role: "platform-viewer" },
    { id: "op-anna", name: "anna.ops", email: "anna.ops@example.test", role: "support" },
  ]);
  return db;
}

const valid = {
  productName: "Serrature Cloud",
  defaultLocale: "en",
  timeZone: "Europe/London",
  supportEmail: "help@example.test",
  statusPageUrl: "https://status.example.test",
};

describe("platform settings: general (P21)", () => {
  it("reads the defaults until saved, then the saved values with who and when", async () => {
    const db = await seeded();
    expect(await settings.general(db, owner)).toEqual({
      values: generalDefaults,
      updatedAt: null,
      updatedByName: null,
    });
    const at = new Date(Date.UTC(2026, 11, 18, 15, 20));
    const saved = await settings.updateGeneral(db, owner, valid, at);
    expect(saved).toEqual({ values: valid, updatedAt: at, updatedByName: "luca" });
    expect((await settings.general(db, viewer)).values.productName).toBe("Serrature Cloud");
  });

  it("records the changed fields in the platform's register", async () => {
    const db = await seeded();
    await settings.updateGeneral(db, owner, { ...generalDefaults, productName: "Altro nome" });
    await settings.updateGeneral(db, owner, { ...generalDefaults, productName: "Altro nome" });
    const rows = await db.select().from(schema.platformAuditLog);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      actorId: "op-luca",
      action: "settings.update",
      details: { section: "general", fields: ["productName"] },
    });
  });

  it("refuses wrong values and operators who may not change settings", async () => {
    const db = await seeded();
    for (const bad of [
      { productName: "" },
      { defaultLocale: "fr" },
      { timeZone: "Mars/Olympus" },
      { supportEmail: "not-an-email" },
      { statusPageUrl: "ftp://status" },
    ])
      await expect(settings.updateGeneral(db, owner, { ...valid, ...bad })).rejects.toMatchObject({ code: "invalid" });
    await expect(settings.updateGeneral(db, viewer, valid)).rejects.toMatchObject({ code: "forbidden" });
    await expect(settings.general(db, support)).rejects.toMatchObject({ code: "forbidden" });
  });
});

describe("platform settings: access and security (P22)", () => {
  const strict = {
    signUp: "domains",
    domains: "@Serramenti.example, tende.example",
    sessionDays: "30",
    codeAttempts: 3,
    codeMinutes: "5",
    inviteDays: "14",
    operatorPasskey: "on",
    supportMinutes: "30",
  };

  it("reads the defaults for sign-in until saved, then the saved values", async () => {
    const db = await seeded();
    expect(await settings.securityForAuth(db)).toEqual(securityDefaults);
    await settings.update(db, owner, "security", strict);
    expect(await settings.securityForAuth(db)).toEqual({
      signUp: "domains",
      domains: ["serramenti.example", "tende.example"],
      sessionDays: 30,
      codeAttempts: 3,
      codeMinutes: 5,
      inviteDays: 14,
      operatorPasskey: true,
      supportMinutes: 30,
    });
    const [row] = await db.select().from(schema.platformAuditLog);
    expect(row?.details).toMatchObject({ section: "security" });
  });

  it("refuses values the sign-in can't use", async () => {
    const db = await seeded();
    for (const bad of [
      { signUp: "everyone" },
      { signUp: "domains", domains: "" },
      { signUp: "domains", domains: "not a domain" },
      { sessionDays: 3 },
      { codeAttempts: 0 },
      { supportMinutes: 120 },
    ])
      await expect(settings.update(db, owner, "security", { ...securityDefaults, ...bad })).rejects.toMatchObject({
        code: "invalid",
      });
    await expect(settings.update(db, support, "security", { ...securityDefaults })).rejects.toMatchObject({
      code: "forbidden",
    });
  });
});

describe("platform settings: email (P23)", () => {
  const domain = { sendingDomain: "mail.example.test" };

  it("keeps the sender on the sending domain", async () => {
    const db = await seeded();
    expect(await settings.emailForAuth(db)).toEqual(emailDefaults);
    const values = { senderName: "Serrature", senderAddress: "ciao@mail.example.test", replyTo: "aiuto@example.test" };
    await settings.update(db, owner, "email", { ...values, language: "it" }, new Date(), domain);
    expect(await settings.emailForAuth(db)).toEqual({ ...values, language: "it" });
    for (const bad of [
      { senderAddress: "ciao@altro.example" },
      { senderAddress: "non è un indirizzo" },
      { replyTo: "x" },
      { language: "fr" },
    ])
      await expect(
        settings.update(db, owner, "email", { ...emailDefaults, ...bad }, new Date(), domain),
      ).rejects.toMatchObject({ code: "invalid" });
  });

  it("sends the test email only to an operator who may change settings", async () => {
    const db = await seeded();
    expect(await settings.testEmailRecipient(db, owner)).toEqual({ email: "luca@example.test", name: "luca" });
    await expect(settings.testEmailRecipient(db, viewer)).rejects.toMatchObject({ code: "forbidden" });
  });
});
