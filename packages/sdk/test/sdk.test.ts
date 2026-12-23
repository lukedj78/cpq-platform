// The SDK (F6.2): requests, retries, errors, pages, and webhook verification.
import { describe, expect, it } from "vitest";
import { CpqApiError, CpqClient, signWebhook, verifyWebhook, WebhookVerificationError } from "../src/index.ts";

type Call = { url: string; init: RequestInit };

function server(answers: (Response | Error)[]) {
  const calls: Call[] = [];
  const fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const a = answers[Math.min(calls.length - 1, answers.length - 1)];
    if (a instanceof Error) throw a;
    return (a as Response).clone();
  }) as unknown as typeof globalThis.fetch;
  return { calls, fetch };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
const apiError = (status: number, code: string, headers: Record<string, string> = {}) =>
  json({ error: { code, message: code, details: { field: "x" } }, request_id: "req_1" }, status, headers);

const key = `cpq_test_${"a".repeat(43)}`;
const client = (fetch: typeof globalThis.fetch, maxRetries = 2) => {
  const pauses: number[] = [];
  const c = new CpqClient({
    apiKey: key,
    baseUrl: "https://cpq.example.com/",
    fetch,
    maxRetries,
    sleep: async (ms) => {
      pauses.push(ms);
    },
  });
  return { c, pauses };
};

describe("CpqClient", () => {
  it("sends the key and JSON, and builds the URL", async () => {
    const s = server([json({ status: "valid" })]);
    const { c } = client(s.fetch);
    await c.configurations.validate({ product: "porta", selections: { larghezza: 3000 } });
    expect(s.calls[0]?.url).toBe("https://cpq.example.com/api/v1/configurations/validate");
    const h = s.calls[0]?.init.headers as Record<string, string>;
    expect(h.authorization).toBe(`Bearer ${key}`);
    expect(h["content-type"]).toBe("application/json");
    expect(JSON.parse(String(s.calls[0]?.init.body))).toEqual({ product: "porta", selections: { larghezza: 3000 } });
    await c.products.get("porta finestra", 2);
    expect(s.calls[1]?.url).toBe("https://cpq.example.com/api/v1/products/porta%20finestra?version=2");
  });

  it("retries on network errors, 429 and 5xx, honouring retry-after, with one Idempotency-Key per write", async () => {
    const get = server([apiError(503, "internal"), new TypeError("fetch failed"), json({ data: [] })]);
    const g = client(get.fetch);
    await g.c.products.list();
    expect(get.calls).toHaveLength(3);
    expect(g.pauses).toHaveLength(2);
    expect((get.calls[0]?.init.headers as Record<string, string> | undefined)?.["idempotency-key"]).toBeUndefined();

    const limited = server([apiError(429, "rate_limited", { "retry-after": "7" }), json({ id: "q" })]);
    const l = client(limited.fetch);
    await l.c.quotes.create({ configuration_id: "c" });
    expect(limited.calls).toHaveLength(2);
    expect(l.pauses).toEqual([7000]);

    const post = server([apiError(503, "internal"), new TypeError("fetch failed"), json({ id: "q" })]);
    await client(post.fetch).c.quotes.create({ configuration_id: "c" });
    const keys = post.calls.map((c) => (c.init.headers as Record<string, string>)["idempotency-key"]);
    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(1);
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);

    const mine = server([json({ id: "q" })]);
    await client(mine.fetch).c.quotes.record("q", "accepted", { idempotencyKey: "erp-order-17" });
    expect((mine.calls[0]?.init.headers as Record<string, string> | undefined)?.["idempotency-key"]).toBe(
      "erp-order-17",
    );

    const conflict = server([apiError(409, "conflict")]);
    await expect(client(conflict.fetch).c.quotes.record("q", "accepted")).rejects.toMatchObject({ code: "conflict" });
    expect(conflict.calls).toHaveLength(1);

    const down = server([new TypeError("fetch failed")]);
    await expect(client(down.fetch, 1).c.quotes.record("q", "accepted")).rejects.toMatchObject({ code: "network" });
    expect(down.calls).toHaveLength(2);
  });

  it("marks a quote and a request imported", async () => {
    const s = server([json({ id: "q" })]);
    const { c } = client(s.fetch);
    await c.quotes.setExternalReference("q 1", "ORD-42");
    expect(s.calls[0]).toMatchObject({
      url: "https://cpq.example.com/api/v1/quotes/q%201/external-reference",
      init: { method: "PUT", body: '{"external_ref":"ORD-42"}' },
    });
    await c.requests.list({ imported: false });
    expect(s.calls[1]?.url).toBe("https://cpq.example.com/api/v1/requests?imported=false");
  });

  it("gives up after maxRetries with the API's error", async () => {
    const s = server([apiError(502, "internal")]);
    const err = await client(s.fetch, 1)
      .c.quotes.get("q")
      .catch((e) => e);
    expect(err).toBeInstanceOf(CpqApiError);
    expect(err).toMatchObject({ status: 502, requestId: "req_1", details: { field: "x" } });
    expect(s.calls).toHaveLength(2);
    const bad = server([apiError(400, "invalid_request")]);
    await expect(client(bad.fetch).c.products.list()).rejects.toMatchObject({ code: "invalid_request" });
    expect(bad.calls).toHaveLength(1);
  });

  it("walks every page", async () => {
    const s = server([
      json({ data: [{ key: "a" }, { key: "b" }], has_more: true, next_cursor: "c1" }),
      json({ data: [{ key: "c" }], has_more: false, next_cursor: null }),
    ]);
    const keys: string[] = [];
    for await (const p of client(s.fetch).c.products.all({ limit: 2 })) keys.push(p.key);
    expect(keys).toEqual(["a", "b", "c"]);
    expect(s.calls[1]?.url).toContain("cursor=c1");
  });

  it("refuses a key that is not one", () => {
    expect(() => new CpqClient({ apiKey: "sk_123", baseUrl: "https://x" })).toThrow();
  });
});

describe("verifyWebhook", () => {
  const secret = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw";
  const id = "msg_p5jXN8AQM9LWM0D4loKWxJek";
  const body = '{"test": 2432232314}';
  const now = new Date(1614265330 * 1000);

  it("matches the Standard Webhooks reference vector", async () => {
    expect(await signWebhook(secret, id, 1614265330, body)).toBe("v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=");
  });

  it("returns the event for a good signature, from Fetch headers or a plain object", async () => {
    const signature = "v1,wrong v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=";
    const plain = { "webhook-id": id, "webhook-timestamp": "1614265330", "webhook-signature": signature };
    expect(await verifyWebhook(secret, plain, body, { now })).toEqual({ test: 2432232314 });
    expect(await verifyWebhook(secret, new Headers(plain), body, { now })).toEqual({ test: 2432232314 });
  });

  it("refuses a changed body, an old timestamp and missing headers", async () => {
    const h = {
      "webhook-id": id,
      "webhook-timestamp": "1614265330",
      "webhook-signature": "v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=",
    };
    await expect(verifyWebhook(secret, h, `${body} `, { now })).rejects.toBeInstanceOf(WebhookVerificationError);
    await expect(verifyWebhook(secret, h, body, { now: new Date(now.getTime() + 600_000) })).rejects.toThrow(
      "timestamp",
    );
    await expect(verifyWebhook(secret, { "webhook-id": id }, body, { now })).rejects.toThrow("missing");
  });
});
