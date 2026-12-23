import { streamText } from "ai";
import { describe, expect, it, vi } from "vitest";
import { agentModel, FAKE_REPLY } from "@/agent/lib/model";
import { appSession } from "@/agent/lib/principal";
import { sessionFromApp } from "@/agent/lib/session";

const request = (cookie?: string) =>
  new Request("http://localhost/eve/v1/session", { method: "POST", headers: cookie ? { cookie } : {} });

describe("eve's model (F4.1)", () => {
  it("is off until the environment names one", () => {
    expect(() => agentModel({})).toThrow(/EVE_MODEL/);
    expect(() => agentModel({ EVE_MODEL: "anthropic/claude" })).toThrow(/EVE_MODEL/);
  });

  it("answers without calling anyone with the stand-in", async () => {
    const { model, contextWindowTokens } = agentModel({ EVE_MODEL: "fake" });
    expect(contextWindowTokens).toBeGreaterThan(0);
    const result = streamText({ model: model as Parameters<typeof streamText>[0]["model"], prompt: "Ciao" });
    expect(await result.text).toBe(FAKE_REPLY);
  });
});

describe("who reaches eve (F4.1)", () => {
  it("lets the walk go on when nobody is signed in", async () => {
    const auth = appSession(async () => null);
    expect(await auth(request())).toBeNull();
  });

  it("takes the company and the role from the app's session", async () => {
    const auth = appSession(async () => ({ userId: "u1", organizationId: "org1", role: "admin" }));
    expect(await auth(request("s=1"))).toEqual({
      authenticator: "app",
      principalId: "u1",
      principalType: "user",
      attributes: { organizationId: "org1", role: "admin" },
    });
  });

  it("refuses with 403 a person eve is not for", async () => {
    for (const refused of ["no-organization", "support-access", "eve-off"] as const) {
      const auth = appSession(async () => ({ refused }));
      await expect(auth(request("s=1"))).rejects.toMatchObject({ status: 403 });
    }
  });
});

describe("the session, asked of the app (F4.1)", () => {
  it("asks nothing without a cookie", async () => {
    const fetcher = vi.fn();
    expect(await sessionFromApp(() => "http://app", fetcher)(new Headers())).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("forwards only the cookie and reads the answer", async () => {
    const fetcher = vi.fn(async () =>
      Response.json({ session: { userId: "u1", organizationId: "org1", role: "owner" } }),
    );
    const read = sessionFromApp(() => "http://app", fetcher as unknown as typeof fetch);
    const headers = new Headers({ cookie: "s=1", authorization: "Bearer x" });
    expect(await read(headers)).toEqual({ userId: "u1", organizationId: "org1", role: "owner" });
    const [url, init] = fetcher.mock.calls[0] as unknown as [URL, RequestInit];
    expect(String(url)).toBe("http://app/api/eve/session");
    expect(init.headers).toEqual({ cookie: "s=1" });
  });

  it("passes the app's refusal on, and fails without the app's address", async () => {
    const fetcher = vi.fn(async () => Response.json({ refused: "eve-off" }));
    expect(
      await sessionFromApp(() => "http://app", fetcher as unknown as typeof fetch)(new Headers({ cookie: "s=1" })),
    ).toEqual({
      refused: "eve-off",
    });
    await expect(sessionFromApp(() => undefined)(new Headers({ cookie: "s=1" }))).rejects.toThrow(/APP_URL/);
  });
});
