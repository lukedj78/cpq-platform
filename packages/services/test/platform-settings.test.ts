// Platform settings (F2.12, board P21): operators with settings:update save them, every change in the register.

import { emailDefaults } from "@cpq-platform/auth/mail";
import { securityDefaults } from "@cpq-platform/auth/security";
import { schema } from "@cpq-platform/db";
import { describe, expect, it } from "vitest";
import type { PlatformContext } from "../src/platform.ts";
import {
  generalDefaults,
  maintenanceDefaults,
  platformSettingsService as settings,
  tenantDefaults,
} from "../src/platform-settings.ts";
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

describe("platform settings: maintenance (P26)", () => {
  const at = (iso: string) => new Date(iso);

  it("switches on by hand or inside the scheduled window, and shows the notice in its dates", async () => {
    const db = await seeded();
    expect(await settings.maintenanceNow(db)).toEqual({ active: false, until: null, notice: null });
    await settings.update(db, owner, "maintenance", {
      ...maintenanceDefaults,
      notice: "Domenica dalle 22 la piattaforma non è disponibile.",
      noticeFrom: "2026-12-20T08:00:00Z",
      noticeTo: "2026-12-22T22:00:00Z",
      windowStart: "2026-12-22T21:00:00Z",
      windowMinutes: "60",
    });
    expect(await settings.maintenanceNow(db, at("2026-12-21T10:00:00Z"))).toEqual({
      active: false,
      until: null,
      notice: "Domenica dalle 22 la piattaforma non è disponibile.",
    });
    expect(await settings.maintenanceNow(db, at("2026-12-22T21:30:00Z"))).toMatchObject({
      active: true,
      until: at("2026-12-22T22:00:00Z"),
    });
    expect(await settings.maintenanceNow(db, at("2026-12-22T22:00:00Z"))).toEqual({
      active: false,
      until: null,
      notice: null,
    });
    await settings.update(db, owner, "maintenance", { ...maintenanceDefaults, maintenance: true });
    expect(await settings.maintenanceNow(db)).toEqual({ active: true, until: null, notice: null });
    const end = "2026-12-22T21:00:00.000Z";
    await settings.update(db, owner, "maintenance", { ...maintenanceDefaults, maintenance: true, expectedEnd: end });
    expect(await settings.maintenanceNow(db, at("2026-12-22T20:00:00Z"))).toMatchObject({ until: at(end) });
  });

  it("refuses a notice without dates or ending before it starts", async () => {
    const db = await seeded();
    for (const bad of [
      { notice: "Avviso" },
      { notice: "Avviso", noticeFrom: "2026-12-22T10:00:00Z", noticeTo: "2026-12-22T09:00:00Z" },
      { windowStart: "domani" },
      { windowMinutes: 45 },
    ])
      await expect(settings.update(db, owner, "maintenance", { ...maintenanceDefaults, ...bad })).rejects.toMatchObject(
        { code: "invalid" },
      );
  });
});

describe("platform settings: new tenants (P25)", () => {
  it("reads the defaults until saved, then the saved plan, trial, pack and functions", async () => {
    const db = await seeded();
    expect(await settings.tenantDefaults(db)).toEqual(tenantDefaults);
    expect(tenantDefaults).toMatchObject({ plan: "starter", trialDays: 30, region: "eu-central", packId: null });
    const next = {
      ...tenantDefaults,
      plan: "professional",
      trialDays: 14,
      packId: "serramenti",
      capabilities: { ...tenantDefaults.capabilities, mcp: true, eve: false },
    };
    const saved = await settings.update(db, owner, "tenants", next, new Date(), { packIds: ["serramenti"] });
    expect(saved.values).toEqual(next);
    expect(await settings.tenantDefaults(db)).toEqual(next);
  });

  it("refuses a plan, a trial, a region or a pack it does not know", async () => {
    const db = await seeded();
    for (const bad of [
      { plan: "gold" },
      { trialDays: 7 },
      { region: "us-east" },
      { packId: "biciclette" },
      { capabilities: { cpq: "yes" } },
    ])
      await expect(
        settings.update(db, owner, "tenants", { ...tenantDefaults, ...bad }, new Date(), { packIds: ["serramenti"] }),
      ).rejects.toMatchObject({ code: "invalid" });
    await expect(settings.update(db, viewer, "tenants", { ...tenantDefaults })).rejects.toMatchObject({
      code: "forbidden",
    });
  });
});
