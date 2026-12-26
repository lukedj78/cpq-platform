import { SIGNATURE_HEADER, verify } from "@cpq-platform/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import usage from "@/agent/hooks/usage";

type Handler = (event: unknown, ctx: unknown) => Promise<void>;
const onUsage = (usage as unknown as { events: Record<string, Handler> }).events["usage.recorded"] as Handler;

const signedIn = { principalId: "u1", attributes: { organizationId: "org-a" } };
const ctxOf = (current: unknown) => ({ session: { id: "s1", auth: { current } } });
const event = (kind: string, u: Record<string, number>) => ({
  data: { kind, usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, ...u } },
});

describe("what eve's model calls cost (F4.1.5)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("sends each model call's tokens and cost to the app, signed, with its session; nothing for nobody", async () => {
    vi.stubEnv("APP_URL", "http://app.test");
    vi.stubEnv("EVE_APP_SECRET", "s".repeat(32));
    const sent: { url: string; body: string; signature: string | null }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: URL, init: RequestInit) => {
        sent.push({
          url: String(url),
          body: String(init.body),
          signature: new Headers(init.headers).get(SIGNATURE_HEADER),
        });
        return Response.json({ ok: true, result: null });
      }),
    );
    await onUsage(event("model", { inputTokens: 1200, outputTokens: 300, costUsd: 0.0123 }), ctxOf(signedIn));
    await onUsage(event("model", { inputTokens: 10 }), ctxOf(null));
    await onUsage(event("model", {}), ctxOf(signedIn));
    await onUsage(event("sandbox", { inputTokens: 5 }), ctxOf(signedIn));
    expect(sent).toHaveLength(1);
    expect(sent[0]?.url).toBe("http://app.test/api/eve/tools/record_usage");
    expect(JSON.parse(sent[0]?.body ?? "")).toEqual({
      caller: { userId: "u1", organizationId: "org-a" },
      input: { inputTokens: 1200, outputTokens: 300, cacheReadTokens: 0, cacheWriteTokens: 0, costUsd: 0.0123 },
      session: "s1",
    });
    expect(verify("s".repeat(32), sent[0]?.body ?? "", sent[0]?.signature ?? null)).toBe(true);
  });
});
