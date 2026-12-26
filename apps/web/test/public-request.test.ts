import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseSiteRequest } from "../lib/site/request";
import it_ from "../messages/it.json";

const sendEmail = vi.hoisted(() => vi.fn());
const settings = vi.hoisted(() => ({ supportEmail: "" as string, defaultLocale: "it" }));
const visitor = vi.hoisted(() => ({ ip: "", program: false }));
const takePublicForm = vi.hoisted(() => vi.fn());
vi.mock("@/lib/server/person", async (original) => ({
  ...(await original<typeof import("../lib/server/person")>()),
  isProgram: async () => visitor.program,
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": visitor.ip }) }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) =>
    key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], it_.SiteForm),
}));
vi.mock("@/lib/server/db", () => ({ getDb: () => ({}) }));
vi.mock("@cpq-platform/services", () => ({
  platformSettingsService: { publicGeneral: async () => ({ values: settings }) },
  requestLimitService: { takePublicForm },
}));
vi.mock("@cpq-platform/config", () => ({
  readEnv: () => ({ PLATFORM_OWNER_EMAILS: "owner@example.com, other@example.com" }),
}));
vi.mock("@cpq-platform/email", async (original) => ({
  ...(await original<typeof import("@cpq-platform/email")>()),
  sendEmail,
}));

const { sendSiteRequestAction } = await import("../lib/site/send-request");

const good = {
  kind: "demo",
  name: "Marta Ferri",
  email: "marta.ferri@auroratende.it",
  company: "Aurora Tende e Pergole",
  sector: "awnings",
  size: "some",
  message: "Vendiamo pergole.",
  consent: true,
};

describe("what the public forms accept", () => {
  it("names the first field that is wrong", () => {
    const field = (change: object) => {
      const result = parseSiteRequest({ ...good, ...change });
      return result.ok ? null : result.field;
    };
    expect(field({})).toBeNull();
    expect(field({ name: "  " })).toBe("name");
    expect(field({ email: "marta@" })).toBe("email");
    expect(field({ company: 3 })).toBe("company");
    expect(field({ message: "a".repeat(2001) })).toBe("message");
    expect(field({ consent: "on" })).toBe("consent");
  });

  it("keeps a name on one line, so it can't add a header to the email", () => {
    const result = parseSiteRequest({ ...good, company: "Aurora\r\nBcc: x@example.com" });
    expect(result.ok && result.request.company).toBe("Aurora Bcc: x@example.com");
  });
});

describe("sending a request", () => {
  beforeEach(() => {
    sendEmail.mockReset().mockResolvedValue({ ok: true, id: "1" });
    settings.supportEmail = "";
    visitor.ip = "203.0.113.7";
    visitor.program = false;
    takePublicForm.mockReset().mockResolvedValue("ok");
  });

  it("writes to the platform's support address, answering to the visitor", async () => {
    settings.supportEmail = "support@example.com";
    expect(await sendSiteRequestAction(good)).toEqual({ ok: true });
    const [, mail, render] = sendEmail.mock.calls[0] ?? [];
    expect(mail).toMatchObject({
      to: "support@example.com",
      replyTo: good.email,
      subject: "Richiesta di demo: Aurora Tende e Pergole",
    });
    expect(JSON.stringify(render(undefined))).toContain("Tende e pergole");
  });

  it("writes to the first owner while there is no support address", async () => {
    await sendSiteRequestAction({ ...good, kind: "contact", topic: "security" });
    expect(sendEmail.mock.calls[0]?.[1]).toMatchObject({ to: "owner@example.com" });
  });

  it("says so when the email did not leave", async () => {
    sendEmail.mockResolvedValue({ ok: false, error: "no" });
    expect(await sendSiteRequestAction(good)).toEqual({ ok: false, reason: "unavailable" });
    sendEmail.mockRejectedValue(new Error("no redirect"));
    expect(await sendSiteRequestAction(good)).toEqual({ ok: false, reason: "unavailable" });
  });

  it("sends nothing for a program that fills the hidden field, one the check finds, nor past the limits", async () => {
    expect(await sendSiteRequestAction({ ...good, website: "https://spam.example" })).toEqual({ ok: true });
    expect(sendEmail).not.toHaveBeenCalled();
    visitor.program = true;
    expect(await sendSiteRequestAction(good)).toEqual({ ok: false, reason: "unverified" });
    visitor.program = false;
    takePublicForm.mockResolvedValue("sender");
    expect(await sendSiteRequestAction(good)).toEqual({ ok: false, reason: "too_many" });
    expect(takePublicForm).toHaveBeenLastCalledWith({}, "203.0.113.7");
    takePublicForm.mockResolvedValue("all");
    expect(await sendSiteRequestAction(good)).toEqual({ ok: false, reason: "unavailable" });
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
