import { sign, verify } from "@cpq-platform/contracts";
import { generateText, streamText } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import { callApp, callerOf } from "@/agent/lib/app-call";
import {
  chooseModel,
  DEFAULT_ANTHROPIC_MODEL,
  FAKE_REPLY,
  fakeTurn,
  noTraining,
  platformModel,
} from "@/agent/lib/model";
import { OWN_KEY_TTL_MS, ownKeys } from "@/agent/lib/own-key";
import { appSession } from "@/agent/lib/principal";
import { sessionFromApp } from "@/agent/lib/session";

const request = (cookie?: string) =>
  new Request("http://localhost/eve/v1/session", { method: "POST", headers: cookie ? { cookie } : {} });

describe("eve's model (F4.1, C14)", () => {
  it("has no platform model until the environment names one, and refuses one it does not know", () => {
    expect(platformModel({})).toBeNull();
    expect(() => platformModel({ EVE_MODEL: "anthropic/claude" })).toThrow(/EVE_MODEL/);
    expect(() => platformModel({ EVE_MODEL: "gateway:" })).toThrow(/EVE_MODEL/);
    expect(() => platformModel({ EVE_MODEL: "gateway:claude sonnet" })).toThrow(/EVE_MODEL/);
    expect(platformModel({ EVE_MODEL: "gateway:anthropic/claude-sonnet-5.5" })).toMatchObject({
      model: { modelId: "anthropic/claude-sonnet-5.5" },
      contextWindowTokens: 200_000,
    });
  });

  it("asks AI Gateway, on every call, for providers that do not train on the data (F4.1.3)", async () => {
    const seen: unknown[] = [];
    const inner = new MockLanguageModelV4({
      doGenerate: async (options) => {
        seen.push(options.providerOptions);
        return {
          content: [{ type: "text", text: "ok" }],
          finishReason: { unified: "stop", raw: undefined },
          usage: {
            inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
            outputTokens: { total: 1, text: 1, reasoning: 0 },
          },
          warnings: [],
        };
      },
    });
    await generateText({
      model: noTraining(inner),
      prompt: "Ciao",
      providerOptions: { gateway: { disallowPromptTraining: false, order: ["anthropic"] } },
    });
    expect(seen).toEqual([{ gateway: { disallowPromptTraining: true, order: ["anthropic"] } }]);
  });

  it("runs on the platform's Anthropic account only with its key (evals)", () => {
    expect(() => platformModel({ EVE_MODEL: "anthropic" })).toThrow(/ANTHROPIC_API_KEY/);
    expect(platformModel({ EVE_MODEL: "anthropic", ANTHROPIC_API_KEY: "k" })?.model).toMatchObject({
      provider: "anthropic.messages",
      modelId: DEFAULT_ANTHROPIC_MODEL,
    });
  });

  it("answers without calling anyone with the stand-in", async () => {
    const platform = platformModel({ EVE_MODEL: "fake" });
    expect(platform?.contextWindowTokens).toBeGreaterThan(0);
    const model = platform?.model as Parameters<typeof streamText>[0]["model"];
    const result = streamText({ model, prompt: "Ciao" });
    expect(await result.text).toBe(FAKE_REPLY);
  });

  it("runs on the organization's own key first, then the platform's model, and otherwise fails the turn", () => {
    const own = { provider: "anthropic" as const, key: "sk-ant-test" };
    const platform = platformModel({ EVE_MODEL: "fake" });
    expect(chooseModel(own, platform, {}).model).toMatchObject({
      provider: "anthropic.messages",
      modelId: DEFAULT_ANTHROPIC_MODEL,
    });
    expect(chooseModel(own, null, { EVE_ANTHROPIC_MODEL: "claude-haiku-5-5" }).model).toMatchObject({
      modelId: "claude-haiku-5-5",
    });
    expect(chooseModel(null, platform, {})).toBe(platform);
    expect(() => chooseModel(null, null, {})).toThrow(/no model/);
  });

  it("keeps an organization's key a minute in memory, per organization", async () => {
    let t = 0;
    const asked: string[] = [];
    const keyOf = ownKeys(
      async (c) => {
        asked.push(c.organizationId);
        return c.organizationId === "org-a" ? { provider: "anthropic", key: "k-a" } : null;
      },
      () => t,
    );
    const a = { userId: "u1", organizationId: "org-a" };
    const b = { userId: "u2", organizationId: "org-b" };
    expect(await keyOf(a)).toEqual({ provider: "anthropic", key: "k-a" });
    expect(await keyOf(b)).toBeNull();
    expect(await keyOf(a)).toEqual({ provider: "anthropic", key: "k-a" });
    expect(asked).toEqual(["org-a", "org-b"]);
    t = OWN_KEY_TTL_MS;
    await keyOf(a);
    expect(asked).toEqual(["org-a", "org-b", "org-a"]);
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

describe("the stand-in drives eve's tools (F4.1)", () => {
  const user = (text: string) => [{ role: "user", content: [{ type: "text", text }] }];
  it("calls the tool the message names, then reports its result", () => {
    expect(fakeTurn(user('/read_draft {"productId":"p1"}'))).toEqual({
      tool: "read_draft",
      input: '{"productId":"p1"}',
    });
    expect(fakeTurn(user("/list_products"))).toEqual({ tool: "list_products", input: "{}" });
    expect(
      fakeTurn([
        ...user("/list_products"),
        { role: "tool", content: [{ type: "tool-result", output: { type: "json", value: [1] } }] },
      ]),
    ).toEqual({ text: "Risultato: [1]" });
    expect(fakeTurn(user("ciao"))).toEqual({ text: FAKE_REPLY });
  });
});

describe("eve's calls to the app (F4.1)", () => {
  const caller = { userId: "u1", organizationId: "org1" };

  it("signs the body; a changed body, another secret or an old signature fail", () => {
    const now = Date.UTC(2026, 11, 23, 12);
    const header = sign("s3cret", "body", now);
    expect(verify("s3cret", "body", header, now + 1000)).toBe(true);
    expect(verify("s3cret", "body!", header, now)).toBe(false);
    expect(verify("other", "body", header, now)).toBe(false);
    expect(verify("s3cret", "body", header, now + 61_000)).toBe(false);
    expect(verify("", "body", header, now)).toBe(false);
    expect(verify("s3cret", "body", null, now)).toBe(false);
  });

  it("names the session's person and signs the call", async () => {
    const fetcher = vi.fn(async () => Response.json({ ok: true, result: [] }));
    const env = { APP_URL: "http://app", EVE_APP_SECRET: "s3cret" };
    expect(await callApp("list_products", caller, {}, env, fetcher as unknown as typeof fetch)).toEqual({
      ok: true,
      result: [],
    });
    const [url, init] = fetcher.mock.calls[0] as unknown as [URL, RequestInit & { headers: Record<string, string> }];
    expect(String(url)).toBe("http://app/api/eve/tools/list_products");
    expect(JSON.parse(String(init.body))).toEqual({ caller, input: {} });
    expect(verify("s3cret", String(init.body), init.headers["x-eve-signature"] ?? null)).toBe(true);
    await expect(callApp("list_products", caller, {}, {})).rejects.toThrow(/EVE_APP_SECRET/);
  });

  it("knows the caller only from a session with a company", () => {
    expect(callerOf({ principalId: "u1", attributes: { organizationId: "org1" } })).toEqual(caller);
    expect(callerOf({ principalId: "local-dev", attributes: {} })).toBeNull();
    expect(callerOf(null)).toBeNull();
  });
});

describe("eve changes the draft only after a yes (F4.12)", () => {
  it("asks the person before every apply_change, with eve's summary", async () => {
    const tool = (await import("@/agent/tools/apply_change")).default as unknown as {
      approval: {
        request: (c: unknown) => unknown;
        prompt: (c: { input: unknown; toolName: string; callId: string }) => string;
      };
    };
    const ask = await tool.approval.request({ toolName: "apply_change", toolInput: {}, callId: "c1", session: {} });
    expect(ask).toBe("user-approval");
    const summary = "Aggiunge l'opzione RAL 7016 al colore della struttura";
    expect(
      tool.approval.prompt({
        input: { productId: "p1", command: { type: "x" }, summary },
        toolName: "apply_change",
        callId: "c1",
      }),
    ).toBe(summary);
  });
});

describe("eve never publishes (F4.12.3)", () => {
  it("has tools to read, propose and apply to the draft, and none to send for review, approve, publish or save", async () => {
    const { readdirSync, readFileSync } = await import("node:fs");
    expect(readdirSync(`${__dirname}/../agent/tools`).sort()).toEqual([
      "apply_change.ts",
      "ask_question.ts",
      "list_documents.ts",
      "list_products.ts",
      "propose_change.ts",
      "propose_configuration.ts",
      "propose_from_documents.ts",
      "propose_tests.ts",
      "read_document.ts",
      "read_draft.ts",
      "read_product.ts",
      "read_tests.ts",
    ]);
    // The app answers only the doors its route names: the draft's, never the review's or the publication's.
    const route = readFileSync(`${__dirname}/../app/api/eve/tools/[tool]/route.ts`, "utf8");
    const doors = [...route.matchAll(/^ {2}async (\w+)\(/gm)].map((m) => m[1]).sort();
    expect(doors).toEqual([
      "apply_change",
      "ask_question",
      "list_documents",
      "list_products",
      "model_key",
      "propose_change",
      "propose_configuration",
      "propose_from_documents",
      "propose_tests",
      "read_document",
      "read_draft",
      "read_product",
      "read_tests",
      "record_usage",
    ]);
  });
});
