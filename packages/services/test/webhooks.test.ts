// Webhooks (F6.4, board C6): endpoints, events written with the change, signed delivery, retries, isolation.
import { schema } from "@cpq-platform/db";
import { describe, expect, it } from "vitest";
import { auditService } from "../src/audit.ts";
import { configurationService as c } from "../src/configurations.ts";
import { quoteService as q } from "../src/quotes.ts";
import {
  deliverDue,
  type FetchLike,
  isPrivateAddress,
  normalizeWebhookUrl,
  onWebhookEvent,
  pinnedLookup,
  signWebhook,
  verifyWebhook,
  WEBHOOK_MAX_ATTEMPTS,
  webhookService as w,
} from "../src/webhooks.ts";
import { widgetService } from "../src/widget.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, ctx, owner, sales, setup } from "./harness.ts";

const date = "2026-12-20";
const publicLookup = async () => ["93.184.216.34"];

type Sent = { url: string; headers: Record<string, string>; body: string; addresses: string[] };
function receiver(statuses: number[] = [200]) {
  const sent: Sent[] = [];
  const fetch: FetchLike = async (url, init, addresses) => {
    sent.push({ url, headers: init.headers as Record<string, string>, body: String(init.body), addresses });
    return { status: statuses[Math.min(sent.length - 1, statuses.length - 1)] ?? 200 };
  };
  return { sent, fetch };
}

async function world() {
  const db = await setup();
  await db.insert(schema.organization).values([
    { id: "org-a", name: "Valbrina Serramenti", slug: "valbrina", createdAt: new Date() },
    { id: "org-b", name: "Altra", slug: "altra", createdAt: new Date() },
  ]);
  const { product, v1 } = await publishedDoor(db);
  return { db, product, v1 };
}

describe("webhook signature", () => {
  it("signs with the Standard Webhooks scheme and verifies within the tolerance", () => {
    const secret = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw";
    // Reference vector from standardwebhooks.com.
    const body = '{"test": 2432232314}';
    expect(signWebhook(secret, "msg_p5jXN8AQM9LWM0D4loKWxJek", 1614265330, body)).toBe(
      "v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=",
    );
    const now = new Date(1614265330 * 1000);
    const headers = {
      id: "msg_p5jXN8AQM9LWM0D4loKWxJek",
      timestamp: "1614265330",
      signature: "v1,wrong v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=",
    };
    expect(verifyWebhook(secret, headers, body, now)).toBe(true);
    expect(verifyWebhook(secret, headers, `${body} `, now)).toBe(false);
    expect(verifyWebhook(secret, headers, body, new Date(now.getTime() + 600_000))).toBe(false);
  });
});

describe("webhook URLs", () => {
  it("accepts https on a public host only", () => {
    expect(normalizeWebhookUrl(" https://erp.example.com/hooks/cpq#x ")).toBe("https://erp.example.com/hooks/cpq");
    for (const bad of [
      "http://erp.example.com/hook",
      "https://localhost/hook",
      "https://127.0.0.1/hook",
      "https://10.1.2.3/hook",
      "https://169.254.169.254/latest",
      "https://[::1]/hook",
      "https://[::ffff:127.0.0.1]/hook",
      "https://[::ffff:7f00:1]/hook",
      "https://[::ffff:a9fe:a9fe]/latest",
      "https://[64:ff9b::7f00:1]/hook",
      "https://printer.local/hook",
      "https://intranet/hook",
      "https://user:pw@erp.example.com/hook",
      "not a url",
    ])
      expect(() => normalizeWebhookUrl(bad), bad).toThrow();
    expect(isPrivateAddress("192.168.1.10")).toBe(true);
    expect(isPrivateAddress("::ffff:10.0.0.1")).toBe(true);
    expect(isPrivateAddress("8.8.8.8")).toBe(false);
  });

  it("judges IPv4-mapped IPv6 by the IPv4 address it carries, in any spelling", () => {
    for (const a of ["::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:a9fe:a9fe", "::ffff:c0a8:10a", "[::ffff:7f00:1]"])
      expect(isPrivateAddress(a), a).toBe(true);
    for (const a of ["64:ff9b::7f00:1", "2002:7f00:1::", "fe80::1%eth0", "fd00::1", "::", "not an ip"])
      expect(isPrivateAddress(a), a).toBe(true);
    expect(isPrivateAddress("::ffff:808:808")).toBe(false);
    expect(isPrivateAddress("2606:4700:4700::1111")).toBe(false);
  });

  it("connects to the address it checked, never to a second DNS answer", async () => {
    const answer = (addresses: string[], all: boolean) =>
      new Promise<unknown>((resolve, reject) =>
        pinnedLookup(addresses)("erp.example.com", { all }, (err: Error | null, address: unknown) =>
          err ? reject(err) : resolve(address),
        ),
      );
    expect(await answer(["93.184.216.34"], false)).toBe("93.184.216.34");
    expect(await answer(["93.184.216.34", "10.0.0.5"], true)).toEqual([{ address: "93.184.216.34", family: 4 }]);
    await expect(answer(["127.0.0.1"], false)).rejects.toThrow("no public address");
  });
});

describe("webhooks", () => {
  it("manages endpoints for owners only, with an audit entry, and keeps the secret out of the list", async () => {
    const { db } = await world();
    expect(await code(w.list(db, sales))).toBe("forbidden");
    const { endpoint, secret } = await w.create(db, owner, {
      url: "https://erp.example.com/hooks/cpq",
      events: ["quote.accepted", "request.created", "quote.accepted"],
    });
    expect(secret).toMatch(/^whsec_/);
    expect(endpoint.events).toEqual(["request.created", "quote.accepted"]);
    expect(await code(w.create(db, owner, { url: "https://erp.example.com", events: ["order.paid"] }))).toBe("invalid");
    const list = await w.list(db, owner);
    expect(JSON.stringify(list)).not.toContain(secret);
    expect(await w.secret(db, owner, endpoint.id)).toBe(secret);
    const rotated = await w.rotateSecret(db, owner, endpoint.id);
    expect(rotated).not.toBe(secret);
    await w.update(db, owner, endpoint.id, { enabled: false });
    expect((await w.list(db, owner)).endpoints[0]?.enabled).toBe(false);
    // Another tenant sees nothing and cannot touch it.
    expect((await w.list(db, ctx("u-b", "owner", "org-b"))).endpoints).toEqual([]);
    expect(await code(w.remove(db, ctx("u-b", "owner", "org-b"), endpoint.id))).toBe("not_found");
    await w.remove(db, owner, endpoint.id);
    const audit = await auditService.list(db, owner, {});
    expect(audit.rows.map((r) => r.action)).toEqual(
      expect.arrayContaining(["webhook.created", "webhook.updated", "webhook.deleted"]),
    );
  });

  it("sends request.created with the engine's snapshot, signed, once per subscribed endpoint", async () => {
    const { db, product, v1 } = await world();
    const erp = await w.create(db, owner, { url: "https://erp.example.com/hooks", events: ["request.created"] });
    await w.create(db, owner, { url: "https://hooks.zapier.com/x", events: ["quote.accepted"] });
    await widgetService.saveSettings(db, owner, {
      enabled: true,
      showPrice: false,
      productIds: [product.id],
      allowedDomains: [],
    });
    const told: string[] = [];
    const stop = onWebhookEvent((org) => told.push(org));
    const sent = await widgetService.submit(db, {
      organizationSlug: "valbrina",
      productKey: "porta",
      versionId: v1.id,
      selections: { manto: "coibentato", larghezza: 4000 },
      contact: { name: "Luca Marini", email: "l.marini@esempio.it", consent: true },
      locale: "it",
      date,
    });
    stop();
    expect(told).toEqual(["org-a"]);
    const r = receiver();
    const run = await deliverDue(db, { fetch: r.fetch, lookup: publicLookup });
    expect(run).toMatchObject({ organizations: 1, delivered: 1, attempted: 1 });
    expect(r.sent).toHaveLength(1);
    const [msg] = r.sent;
    if (!msg) throw new Error("nothing sent");
    expect(msg.url).toBe("https://erp.example.com/hooks");
    expect(msg.addresses).toEqual(["93.184.216.34"]);
    const event = JSON.parse(msg.body);
    expect(event).toMatchObject({
      type: "request.created",
      data: {
        id: sent.requestId,
        contact: { name: "Luca Marini", email: "l.marini@esempio.it" },
        configuration: { code: sent.code, status: "valid", price: { gross: "122000" } },
        product: { key: "porta" },
        model_version: { id: v1.id, number: 1 },
      },
    });
    const secret = await w.secret(db, owner, erp.endpoint.id);
    expect(
      verifyWebhook(
        secret,
        {
          id: msg.headers["webhook-id"] ?? "",
          timestamp: msg.headers["webhook-timestamp"] ?? "",
          signature: msg.headers["webhook-signature"] ?? "",
        },
        msg.body,
      ),
    ).toBe(true);
    // Nothing left to send.
    expect((await deliverDue(db, { fetch: r.fetch, lookup: publicLookup })).attempted).toBe(0);
    const log = await w.list(db, owner);
    expect(log.deliveries[0]).toMatchObject({ eventType: "request.created", status: "delivered", responseStatus: 200 });
  });

  it("sends quote.created and quote.accepted with the frozen quote", async () => {
    const { db, v1 } = await world();
    await w.create(db, owner, { url: "https://erp.example.com/hooks", events: ["quote.created", "quote.accepted"] });
    const cfg = await c.save(db, sales, {
      versionId: v1.id,
      date,
      input: { name: "Capannone Rossi", selections: { manto: "coibentato", larghezza: 4000 } },
    });
    const quote = await q.create(db, sales, { configurationId: cfg.id, date, issuer: { name: "Valbrina" } });
    await q.record(db, sales, quote.id, "sent");
    await q.record(db, sales, quote.id, "accepted");
    const r = receiver();
    await deliverDue(db, { fetch: r.fetch, lookup: publicLookup });
    const events = r.sent.map((s) => JSON.parse(s.body));
    expect(events.map((e) => e.type)).toEqual(["quote.created", "quote.accepted"]);
    expect(events[1]).toMatchObject({
      data: {
        id: quote.id,
        code: quote.code,
        price_date: date,
        total: { gross: "122000" },
        selections: { manto: "coibentato", larghezza: 4000 },
        model_version: { id: v1.id, number: 1 },
        accepted_at: expect.any(String),
      },
    });
    // A refused change writes no event: the outbox commits with the change or not at all.
    expect(await code(q.record(db, sales, quote.id, "accepted"))).toBe("conflict");
    expect((await w.list(db, owner)).deliveries).toHaveLength(2);
  });

  it("retries with growing pauses, then gives up; never sends to a private address", async () => {
    const { db } = await world();
    const { endpoint } = await w.create(db, owner, { url: "https://erp.example.com/hooks", events: ["quote.created"] });
    await w.test(db, owner, endpoint.id);
    const down = receiver([503]);
    let now = new Date();
    for (let i = 0; i < WEBHOOK_MAX_ATTEMPTS; i++) {
      await deliverDue(db, { fetch: down.fetch, lookup: publicLookup, now });
      // Before the pause ends nothing is sent again.
      expect((await deliverDue(db, { fetch: down.fetch, lookup: publicLookup, now })).attempted).toBe(0);
      now = new Date(now.getTime() + 2 * 86_400_000);
    }
    expect(down.sent).toHaveLength(WEBHOOK_MAX_ATTEMPTS);
    expect((await w.list(db, owner)).deliveries[0]).toMatchObject({
      status: "failed",
      attempts: WEBHOOK_MAX_ATTEMPTS,
      responseStatus: 503,
    });
    expect((await w.list(db, owner)).endpoints[0]?.failing).toMatchObject({ count: 1 });
    // "Riprova ora": due at once, with a fresh set of attempts.
    expect(await w.retry(db, owner, endpoint.id)).toBe(1);
    const up = receiver();
    await deliverDue(db, { fetch: up.fetch, lookup: publicLookup, now: new Date(now.getTime() + 1000) });
    expect(up.sent).toHaveLength(1);
    expect((await w.list(db, owner)).endpoints[0]?.failing).toBeNull();

    await w.test(db, owner, endpoint.id);
    const r = receiver();
    await deliverDue(db, { fetch: r.fetch, lookup: async () => ["10.0.0.5"], now });
    expect(r.sent).toHaveLength(0);
    expect((await w.list(db, owner)).deliveries[0]).toMatchObject({
      status: "pending",
      error: "host resolves to a private address",
    });
  });

  it("keeps each attempt of a delivery, with what the endpoint answered, and retries one alone (C28)", async () => {
    const { db } = await world();
    const { endpoint } = await w.create(db, owner, { url: "https://erp.example.com/hooks", events: ["quote.created"] });
    await w.test(db, owner, endpoint.id);
    const now = new Date();
    const fetch: FetchLike = async () => ({ status: 500, body: '{"error":"db timeout"}' });
    await deliverDue(db, { fetch, lookup: publicLookup, now });
    await deliverDue(db, { fetch, lookup: publicLookup, now: new Date(now.getTime() + 86_400_000) });
    const id = (await w.list(db, owner)).deliveries[0]?.id ?? "";
    const seen = await w.delivery(db, owner, id);
    expect(seen).toMatchObject({ attempts: 2, responseStatus: 500, responseBody: '{"error":"db timeout"}' });
    expect(seen.attemptLog.map((a) => a.status)).toEqual([500, 500]);
    expect(seen.request.headers["webhook-signature"]).toMatch(/^v1,/);

    // Another delivery waits its own turn: only the one asked for goes out at once.
    await w.test(db, owner, endpoint.id);
    await deliverDue(db, { fetch, lookup: publicLookup });
    await w.retryDelivery(db, owner, id);
    const up = receiver();
    await deliverDue(db, { fetch: up.fetch, lookup: publicLookup, now: new Date(Date.now() + 1000) });
    expect(up.sent).toHaveLength(1);
    expect(await w.delivery(db, owner, id)).toMatchObject({ status: "delivered" });
    expect(await code(w.retryDelivery(db, owner, id))).toBe("conflict");
    expect(await code(w.delivery(db, sales, id))).toBe("forbidden");
    expect(await code(w.delivery(db, ctx("u-b", "owner", "org-b"), id))).toBe("not_found");
  });
});
