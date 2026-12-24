// Boards C21 and C22: a change tells whoever may act on it, in their own organization, once, where they chose; done
// by someone, it leaves everybody's "Da fare".
import { type Db, schema } from "@cpq-platform/db";
import { beforeEach, expect, it } from "vitest";
import {
  eveRunsService,
  modelService as m,
  type NoticeEvent,
  notificationService as n,
  noticeMail,
  onNoticeEvent,
  siteRequestService,
} from "../src/index.ts";
import { deliverDue, WEBHOOK_MAX_ATTEMPTS, webhookService } from "../src/webhooks.ts";
import { widgetService } from "../src/widget.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, ctx, modeler, owner, sales, setup } from "./harness.ts";

let db: Db;
const admin = ctx("u-admin", "admin");

beforeEach(async () => {
  db = await setup();
  await db.insert(schema.organization).values([
    { id: "org-a", name: "Valbrina Serramenti", slug: "valbrina", createdAt: new Date() },
    { id: "org-b", name: "Altra", slug: "altra", createdAt: new Date() },
  ]);
  const people = [
    ["u-owner", "org-a", "owner"],
    ["u-admin", "org-a", "admin"],
    ["u-modeler", "org-a", "modeler"],
    ["u-sales", "org-a", "sales"],
    ["u-altro", "org-b", "owner"],
  ] as const;
  await db.insert(schema.user).values(people.map(([id]) => ({ id, name: id, email: `${id}@example.test` })));
  await db.insert(schema.member).values(
    people.map(([userId, organizationId, role]) => ({
      id: `m-${userId}`,
      userId,
      organizationId,
      role,
      createdAt: new Date(),
    })),
  );
});

const kinds = async (who = owner) => (await n.list(db, who)).toDo.map((x) => x.kind);

it("tells the approvers a draft waits, until someone decides or changes it", async () => {
  const { product } = await publishedDoor(db);
  expect(await kinds()).toEqual([]);

  await m.applyCommand(db, admin, product.id, {
    type: "attribute.add",
    attribute: { id: "maniglia", type: "boolean" },
  });
  await m.requestReview(db, admin, product.id);
  const [notice] = (await n.list(db, owner)).toDo;
  expect(notice).toMatchObject({ kind: "review_requested", details: { product: "porta", version: 2 }, read: false });
  // Not to who asked, nor to who can't approve, nor to another organization.
  expect(await kinds(admin)).toEqual([]);
  expect(await kinds(modeler)).toEqual([]);
  expect(await kinds(ctx("u-altro", "owner", "org-b"))).toEqual([]);

  await m.reject(db, owner, product.id);
  expect(await kinds()).toEqual([]);
  // Asked again, told again.
  await m.requestReview(db, admin, product.id);
  expect(await kinds()).toEqual(["review_requested"]);
  await m.approve(db, owner, product.id);
  expect(await kinds()).toEqual([]);
  expect((await n.list(db, owner)).latest.length).toBeGreaterThanOrEqual(2);
});

it("tells who makes quotes about a request from the site, and lets each turn the app or the email off", async () => {
  const { product, v1 } = await publishedDoor(db);
  await widgetService.saveSettings(db, owner, {
    enabled: true,
    showPrice: false,
    productIds: [product.id],
    allowedDomains: [],
  });
  await n.setPreference(db, admin, { kind: "site_request", inApp: false, email: true });
  await n.setPreference(db, sales, { kind: "site_request", inApp: true, email: false });
  const { requestId } = await widgetService.submit(db, {
    organizationSlug: "valbrina",
    productKey: "porta",
    versionId: v1.id,
    selections: { larghezza: 3000, manto: "coibentato" },
    locale: "it",
    date: "2026-12-20",
    contact: { name: "Marta Galli", email: "marta@example.test", consent: true },
  });
  expect(await kinds(sales)).toEqual(["site_request"]);
  expect(await kinds(admin)).toEqual([]);
  expect(await kinds(modeler)).toEqual([]);
  const notice = await siteRequestService.notice(db, { organizationId: "org-a", requestId, date: "2026-12-20" });
  // The one salesperson said no: it does not go to the owners in their place.
  expect(notice.recipients).toEqual([]);

  await siteRequestService.setStatus(db, sales, requestId, "handled");
  expect(await kinds(owner)).toEqual([]);
});

it("tells who gave eve the work when it waits for them and when it is done", async () => {
  const { product } = await publishedDoor(db);
  const { id } = await eveRunsService.start(db, modeler, {
    kind: "documents",
    productId: product.id,
    subject: "il listino 2027",
  });
  const at = (minute: number) => new Date(Date.UTC(2026, 11, 24, 10, minute));
  await eveRunsService.update(db, modeler, id, { status: "awaiting" }, at(1));
  await eveRunsService.update(db, modeler, id, { status: "awaiting", result: { proposals: 3 } }, at(2));
  expect(await kinds(modeler)).toEqual(["proposal_pending"]);
  expect(await kinds(owner)).toEqual([]);
  await eveRunsService.update(db, modeler, id, { status: "running" }, at(3));
  expect(await kinds(modeler)).toEqual([]);
  await eveRunsService.update(db, modeler, id, { status: "done", result: { proposals: 12 } }, at(4));
  const { latest } = await n.list(db, modeler);
  expect(latest).toHaveLength(2);
  expect(latest.find((x) => x.kind === "eve_done")).toMatchObject({
    details: { work: "documents", subject: "il listino 2027", product: "porta", proposals: 12 },
    toDo: false,
  });
});

it("tells who manages the webhooks when an endpoint takes nothing after every retry", async () => {
  await webhookService.create(db, owner, { url: "https://erp.example.com/hook", events: ["model.published"] });
  await publishedDoor(db);
  let now = new Date(Date.now() + 1000);
  for (let i = 0; i < WEBHOOK_MAX_ATTEMPTS; i++) {
    await deliverDue(db, { now, fetch: async () => ({ status: 500 }), lookup: async () => ["93.184.216.34"] });
    now = new Date(now.getTime() + 25 * 3_600_000);
  }
  const [notice] = (await n.list(db, admin)).latest;
  expect(notice).toMatchObject({ kind: "webhook_failing", details: { host: "erp.example.com" }, toDo: false });
  expect((await n.list(db, sales)).latest).toEqual([]);
});

it("asks the owners for access once a day, and marks only one's own as read", async () => {
  await n.requestAccess(db, sales, "modeler");
  await n.requestAccess(db, sales, "modeler");
  expect(await kinds()).toEqual(["access_requested"]);
  expect(await kinds(admin)).toEqual([]);
  await n.markRead(db, sales);
  expect((await n.list(db, owner)).unread).toBe(1);
  await n.markRead(db, owner);
  expect((await n.list(db, owner)).unread).toBe(0);
  expect((await n.list(db, owner)).latest).toHaveLength(1);
});

it("keeps an operator's read-only access from changing anything", async () => {
  const operator = { ...owner, readOnly: true };
  expect(await code(n.markRead(db, operator))).toBe("forbidden");
  expect(await code(n.setPreference(db, operator, { kind: "eve_done", inApp: false, email: false }))).toBe("forbidden");
  expect(await code(n.requestAccess(db, operator, "modeler"))).toBe("forbidden");
});

it("says by email who asked, what changed and what it touches, only while it is still true", async () => {
  const { product } = await publishedDoor(db);
  const said: NoticeEvent[] = [];
  const stop = onNoticeEvent((org, e) => org === "org-a" && said.push(e));
  await m.applyCommand(db, modeler, product.id, {
    type: "attribute.add",
    attribute: { id: "maniglia", type: "boolean" },
  });
  await m.requestReview(db, modeler, product.id);
  await n.setPreference(db, admin, { kind: "review_requested", inApp: true, email: false });
  const [asked] = said;
  expect(asked).toMatchObject({ kind: "review_requested" });
  if (!asked) return;
  expect(await noticeMail(db, "org-a", asked)).toMatchObject({
    organizationName: "Valbrina Serramenti",
    by: "u-modeler",
    productName: "Porta industriale",
    version: 2,
    changes: 1,
    toReview: 0,
    recipients: [{ userId: "u-owner" }],
  });

  await m.approve(db, owner, product.id);
  expect(await noticeMail(db, "org-a", asked)).toBeNull();
  await m.publish(db, owner, product.id);
  stop();
  const out = said[1];
  expect(out).toMatchObject({ kind: "model_published", requestedBy: "u-modeler" });
  if (!out) return;
  expect(await noticeMail(db, "org-a", out)).toMatchObject({
    version: 2,
    approvedBy: "u-owner",
    recipients: [{ userId: "u-modeler" }],
  });
  // Another organization reads nothing of it.
  expect(await noticeMail(db, "org-b", out)).toBeNull();
});

it("writes about a failing endpoint once a day", async () => {
  await webhookService.create(db, owner, { url: "https://erp.example.com/hook", events: ["model.published"] });
  const { product } = await publishedDoor(db);
  await m.requestReview(db, modeler, product.id);
  await m.approve(db, owner, product.id);
  await m.publish(db, modeler, product.id);
  const said: NoticeEvent[] = [];
  const stop = onNoticeEvent((_, e) => said.push(e));
  let now = new Date(Date.now() + 1000);
  for (let i = 0; i < WEBHOOK_MAX_ATTEMPTS; i++) {
    await deliverDue(db, { now, fetch: async () => ({ status: 500 }), lookup: async () => ["93.184.216.34"] });
    now = new Date(now.getTime() + 25 * 3_600_000);
  }
  stop();
  expect(said).toHaveLength(1);
  const [event] = said;
  if (!event) return;
  expect(await noticeMail(db, "org-a", event)).toMatchObject({
    kind: "webhook_failing",
    lastError: "500",
    attempts: WEBHOOK_MAX_ATTEMPTS,
    queued: 0,
  });
});
