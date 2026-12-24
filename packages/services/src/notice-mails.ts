/**
 * The emails that tell someone in the organization about a change (boards M5, M6, M7, M9, M10, M15). The change says what
 * happened inside its own transaction (`tellByEmail`); once it is committed, the app asks `noticeMail` who hears it and
 * what the email says, and sends it. A change that rolled back is not found then, so nobody hears it.
 */
import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import { DraftDocumentSchema } from "@cpq-platform/engine";
import { and, count, desc, eq, gte, max, ne, sql } from "drizzle-orm";
import { impactOn } from "./configurations.ts";
import { ServiceError } from "./context.ts";
import type { EveRunResult } from "./eve-runs.ts";
import { runAll } from "./models.ts";
import type { NoticeEvent } from "./notice-events.ts";
import { emailRecipients, mayAll, type Recipient } from "./notifications.ts";
import { organizationDefaults } from "./organization-settings.ts";
import { publishedPacks } from "./packs.ts";
import { personLabel } from "./people.ts";

const { eveRuns, member, modelDraftCommands, modelDrafts, modelVersions, organization, products, user } = schema;
const { tenantProfiles, webhookDeliveries, webhookEndpoints } = schema;

interface About {
  organizationName: string;
  /** The organization's language (board C9), or null when it has none of its own. */
  locale: "it" | "en" | null;
  recipients: Recipient[];
}

export type NoticeMail = About &
  (
    | {
        kind: "review_requested";
        productId: string;
        productKey: string;
        productName: string;
        by: string;
        draft: number;
        version: number;
        changes: number;
        tests: { passed: number; total: number };
        /** Saved configurations that would change price or stop being valid; null on a first version. */
        toReview: number | null;
      }
    | {
        kind: "model_published";
        productId: string;
        productKey: string;
        versionId: string;
        version: number;
        sha: string;
        approvedBy: string;
      }
    | {
        kind: "webhook_failing";
        url: string;
        /** The first delivery refused since the last one that went through. */
        since: Date;
        lastError: string;
        lastAt: Date;
        queued: number;
        attempts: number;
      }
    | {
        kind: "eve_done";
        work: string;
        subject: string;
        productId: string | null;
        productKey: string | null;
        result: EveRunResult;
      }
    | { kind: "support_access"; reason: string; minutes: number; readOnly: boolean; at: Date }
    /** `pack`: the industry pack the operator gave the tenant, by name. */
    | { kind: "owner_joined"; pack: string | null }
  );

const nameOf = async (tx: Tx, userId: string | null) => {
  if (!userId) return "";
  const [u] = await tx.select({ name: personLabel }).from(user).where(eq(user.id, userId));
  return u?.name ?? "";
};

async function memberEmail(tx: Tx, organizationId: string, userId: string): Promise<Recipient[]> {
  return tx
    .select({ userId: user.id, email: user.email, name: user.name })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(and(eq(member.organizationId, organizationId), eq(member.userId, userId)));
}

type Said<K extends NoticeMail["kind"]> = Omit<Extract<NoticeMail, { kind: K }>, "organizationName" | "locale"> | null;

async function review(
  tx: Tx,
  org: string,
  e: Extract<NoticeEvent, { kind: "review_requested" }>,
  date: string,
): Promise<Said<"review_requested">> {
  const [row] = await tx
    .select({ draft: modelDrafts, key: products.key, name: products.name })
    .from(modelDrafts)
    .innerJoin(products, eq(products.id, modelDrafts.productId))
    .where(eq(modelDrafts.id, e.draftId));
  // Decided or taken back before the email left: there is nothing to approve any more.
  if (row?.draft.status !== "in_review") return null;
  const d = row.draft;
  const document = DraftDocumentSchema.parse(d.document);
  const [[last], [changes], tests, base] = await Promise.all([
    tx
      .select({ n: max(modelVersions.number) })
      .from(modelVersions)
      .where(eq(modelVersions.productId, d.productId)),
    tx.select({ n: count() }).from(modelDraftCommands).where(eq(modelDraftCommands.draftId, d.id)),
    runAll(tx, d.productId, document),
    d.baseVersionId
      ? tx
          .select({ document: modelVersions.document })
          .from(modelVersions)
          .where(eq(modelVersions.id, d.baseVersionId))
          .then((r) => r[0])
      : undefined,
  ]);
  const impact =
    base && d.baseVersionId
      ? await impactOn(tx, {
          versionId: d.baseVersionId,
          from: DraftDocumentSchema.parse(base.document),
          to: document,
          date,
        })
      : null;
  return {
    kind: "review_requested",
    recipients: (await emailRecipients(tx, org, "review_requested", mayAll("model:approve"))).filter(
      (r) => r.userId !== d.reviewRequestedBy,
    ),
    productId: d.productId,
    productKey: row.key,
    productName: row.name,
    by: await nameOf(tx, d.reviewRequestedBy),
    draft: d.number,
    version: (last?.n ?? 0) + 1,
    changes: changes?.n ?? 0,
    tests: { passed: tests.filter((t) => t.result.passed).length, total: tests.length },
    toReview: impact ? impact.invalid + impact.priceChanged : null,
  };
}

async function published(
  tx: Tx,
  org: string,
  e: Extract<NoticeEvent, { kind: "model_published" }>,
): Promise<Said<"model_published">> {
  const [row] = await tx
    .select({ version: modelVersions, key: products.key })
    .from(modelVersions)
    .innerJoin(products, eq(products.id, modelVersions.productId))
    .where(eq(modelVersions.id, e.versionId));
  if (!row) return null;
  return {
    kind: "model_published",
    recipients: await memberEmail(tx, org, e.requestedBy),
    productId: row.version.productId,
    productKey: row.key,
    versionId: row.version.id,
    version: row.version.number,
    sha: row.version.documentSha256.slice(0, 7),
    approvedBy: await nameOf(tx, row.version.approvedBy),
  };
}

async function failing(
  tx: Tx,
  org: string,
  e: Extract<NoticeEvent, { kind: "webhook_failing" }>,
): Promise<Said<"webhook_failing">> {
  const [endpoint] = await tx.select().from(webhookEndpoints).where(eq(webhookEndpoints.id, e.endpointId));
  if (!endpoint) return null;
  const mine = eq(webhookDeliveries.endpointId, e.endpointId);
  const [ok] = await tx
    .select({ at: max(webhookDeliveries.deliveredAt) })
    .from(webhookDeliveries)
    .where(mine);
  const [failed] = await tx
    .select()
    .from(webhookDeliveries)
    .where(and(mine, eq(webhookDeliveries.id, e.deliveryId)));
  const [first] = await tx
    .select({ at: webhookDeliveries.createdAt })
    .from(webhookDeliveries)
    .where(
      and(
        mine,
        ne(webhookDeliveries.status, "delivered"),
        ok?.at ? gte(webhookDeliveries.createdAt, ok.at) : undefined,
      ),
    )
    .orderBy(webhookDeliveries.createdAt)
    .limit(1);
  const [queued] = await tx
    .select({ n: count() })
    .from(webhookDeliveries)
    .where(and(mine, eq(webhookDeliveries.status, "pending")));
  if (!failed) return null;
  return {
    kind: "webhook_failing",
    recipients: await emailRecipients(tx, org, "webhook_failing", mayAll("webhook:manage")),
    url: endpoint.url,
    since: first?.at ?? failed.createdAt,
    lastError: failed.lastResponseStatus ? String(failed.lastResponseStatus) : (failed.lastError ?? ""),
    lastAt: failed.nextAttemptAt,
    queued: queued?.n ?? 0,
    attempts: failed.attempts,
  };
}

async function eveDone(tx: Tx, org: string, e: Extract<NoticeEvent, { kind: "eve_done" }>): Promise<Said<"eve_done">> {
  const [row] = await tx
    .select({ run: eveRuns, key: products.key })
    .from(eveRuns)
    .leftJoin(products, eq(products.id, eveRuns.productId))
    .where(eq(eveRuns.id, e.runId))
    .orderBy(desc(eveRuns.updatedAt));
  if (row?.run.status !== "done") return null;
  return {
    kind: "eve_done",
    recipients: (await emailRecipients(tx, org, "eve_done")).filter((r) => r.userId === row.run.userId),
    work: row.run.kind,
    subject: row.run.subject,
    productId: row.run.productId,
    productKey: row.key,
    result: row.run.result as EveRunResult,
  };
}

/** Every owner hears of a support access: it is about their data, so no preference turns it off. */
async function owners(tx: Tx, org: string): Promise<Recipient[]> {
  return tx
    .select({ userId: user.id, email: user.email, name: user.name })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(
      and(
        eq(member.organizationId, org),
        sql`'owner' = any(string_to_array(replace(${member.role}, ' ', ''), ','))`,
        sql`coalesce(${user.banned}, false) = false`,
      ),
    );
}

/** The welcome is for the tenant's first person, when an operator made it (board P3): nobody else finds it new. */
async function ownerJoined(
  tx: Tx,
  org: string,
  e: Extract<NoticeEvent, { kind: "owner_joined" }>,
  packs: Awaited<ReturnType<typeof publishedPacks>>,
): Promise<Said<"owner_joined">> {
  const [[tenant], members] = await Promise.all([
    tx.select({ packId: tenantProfiles.packId }).from(tenantProfiles).where(eq(tenantProfiles.organizationId, org)),
    tx.select({ userId: member.userId }).from(member).where(eq(member.organizationId, org)),
  ]);
  if (!tenant || members.length !== 1) return null;
  return {
    kind: "owner_joined",
    recipients: await memberEmail(tx, org, e.userId),
    pack: (tenant.packId && packs.get(tenant.packId)?.[0]?.name) || null,
  };
}

/** What an event's email says and who gets it; null when the change is gone or nobody wants to hear it. */
export async function noticeMail(
  db: Db,
  organizationId: string,
  event: NoticeEvent,
  date = new Date().toISOString().slice(0, 10),
): Promise<NoticeMail | null> {
  const [org] = await db
    .select({ name: organization.name, metadata: organization.metadata })
    .from(organization)
    .where(eq(organization.id, organizationId));
  if (!org) throw new ServiceError("not_found", "organization not found");
  const packs = event.kind === "owner_joined" ? await publishedPacks(db, organizationId) : new Map();
  const said = await withTenant(db, { organizationId }, async (tx) => {
    switch (event.kind) {
      case "review_requested":
        return review(tx, organizationId, event, date);
      case "model_published":
        return published(tx, organizationId, event);
      case "webhook_failing":
        return failing(tx, organizationId, event);
      case "eve_done":
        return eveDone(tx, organizationId, event);
      case "support_access":
        return { ...event, recipients: await owners(tx, organizationId) };
      case "owner_joined":
        return ownerJoined(tx, organizationId, event, packs);
    }
  });
  if (!said?.recipients.length) return null;
  return { organizationName: org.name, locale: organizationDefaults(org.metadata).locale, ...said };
}
