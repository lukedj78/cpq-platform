// Website requests (F6.8, board G8): list, detail, archive, quote.
import { schema } from "@cpq-platform/db";
import { describe, expect, it } from "vitest";
import { auditService } from "../src/audit.ts";
import { quoteService as q } from "../src/quotes.ts";
import { siteRequestService as r } from "../src/site-requests.ts";
import { widgetService as w } from "../src/widget.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, ctx, owner, sales, setup } from "./harness.ts";

const date = "2026-12-20";

async function withRequests() {
  const db = await setup();
  await db
    .insert(schema.organization)
    .values([{ id: "org-a", name: "Valbrina Serramenti", slug: "valbrina", createdAt: new Date() }]);
  const { product, v1 } = await publishedDoor(db);
  await w.saveSettings(db, owner, { enabled: true, showPrice: false, productIds: [product.id], allowedDomains: [] });
  const send = (name: string, email: string) =>
    w.submit(db, {
      organizationSlug: "valbrina",
      productKey: "porta",
      versionId: v1.id,
      selections: { manto: "coibentato", larghezza: 4000 },
      contact: { name, email, consent: true, message: "Montaggio a marzo" },
      locale: "it",
      date,
    });
  const first = await send("Luca Marini", "l.marini@esempio.it");
  const second = await send("Sara Conti", "s.conti@esempio.it");
  return { db, first, second };
}

describe("site requests", () => {
  it("lists the requests newest first, with their configuration", async () => {
    const { db, first, second } = await withRequests();
    const rows = await r.list(db, sales);
    expect(rows.map((x) => x.name)).toEqual(["Sara Conti", "Luca Marini"]);
    expect(rows[1]).toMatchObject({ status: "new", code: first.code, productName: expect.any(String) });
    expect(rows[0]?.code).toBe(second.code);

    const one = await r.get(db, sales, first.requestId, date);
    expect(one).toMatchObject({
      name: "Luca Marini",
      message: "Montaggio a marzo",
      gross: "122000",
      versionNumber: 1,
      engine: { status: "valid" },
    });
    expect(one.engine.ms).toBeGreaterThan(0);
    expect(await code(r.get(db, sales, "nessuna", date))).toBe("not_found");
  });

  it("archives a request and records it", async () => {
    const { db, first } = await withRequests();
    await r.setStatus(db, sales, first.requestId, "archived");
    expect((await r.get(db, sales, first.requestId, date)).status).toBe("archived");
    const { rows: entries } = await auditService.list(db, owner);
    expect(entries.some((e) => e.action === "site_request.status" && e.details.status === "archived")).toBe(true);
    expect(await code(r.setStatus(db, sales, first.requestId, "deleted" as "new"))).toBe("invalid");
  });

  it("makes a quote from a request, which is then handled", async () => {
    const { db, first } = await withRequests();
    const quote = await r.quote(db, sales, first.requestId, { date, issuer: { name: "Valbrina Serramenti" } });
    expect((await q.get(db, sales, quote.id)).breakdown.gross).toBe("122000");
    expect((await r.get(db, sales, first.requestId, date)).status).toBe("handled");
  });

  it("keeps requests in their tenant", async () => {
    const { db } = await withRequests();
    expect(await r.list(db, ctx("u-other", "sales", "org-b"))).toEqual([]);
  });

  it("tells the sellers, or the owners when there are none, with the configuration's values (F6.8.13)", async () => {
    const { db, first } = await withRequests();
    const at = new Date(Date.UTC(2026, 11, 22));
    await db.insert(schema.user).values([
      { id: "u-owner", name: "Luca", email: "luca@valbrina.test" },
      { id: "u-sara", name: "Sara", email: "sara@valbrina.test" },
      { id: "u-banned", name: "Ex", email: "ex@valbrina.test", banned: true },
      { id: "u-modeler", name: "Marco", email: "marco@valbrina.test" },
    ]);
    await db.insert(schema.member).values([
      { id: "m-owner", organizationId: "org-a", userId: "u-owner", role: "owner", createdAt: at },
      { id: "m-modeler", organizationId: "org-a", userId: "u-modeler", role: "modeler", createdAt: at },
    ]);
    const before = await r.notice(db, { organizationId: "org-a", requestId: first.requestId, date });
    expect(before.recipients.map((x) => x.email)).toEqual(["luca@valbrina.test"]);
    expect(before.organizationName).toBe("Valbrina Serramenti");
    expect(before.request).toMatchObject({ name: "Luca Marini", code: first.code, gross: "122000", locale: "it" });
    expect(before.values).toMatchObject({ manto: "coibentato", larghezza: 4000 });

    await db.insert(schema.member).values([
      { id: "m-sara", organizationId: "org-a", userId: "u-sara", role: "sales", createdAt: at },
      { id: "m-banned", organizationId: "org-a", userId: "u-banned", role: "sales", createdAt: at },
    ]);
    const after = await r.notice(db, { organizationId: "org-a", requestId: first.requestId, date });
    expect(after.recipients.map((x) => x.email)).toEqual(["sara@valbrina.test"]);
    // Another organization's request is not there to tell.
    expect(await code(r.notice(db, { organizationId: "org-b", requestId: first.requestId, date }))).toBe("not_found");
  });
});
