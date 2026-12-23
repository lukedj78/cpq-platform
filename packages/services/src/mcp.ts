/**
 * MCP server (roadmap F6.3, ADR 0019): what an agent does with an API key over MCP. The same services, permissions
 * and audit as the REST API: the configuration tools are `apiService` on the `mcp` channel, so a key with
 * `configure` reaches over MCP exactly what it reaches over HTTP. The modelling tools change a product's draft, as
 * a modeller would, with `models:draft`; nothing here reviews, approves or publishes, so a change by an agent
 * becomes a version only when a person takes the draft through review (ADR 0012: eve proposes, the engine decides,
 * a person publishes).
 */

import { createHash } from "node:crypto";
import { type Db, schema, withTenant } from "@cpq-platform/db";
import { type DraftDocument, diffVersions, emptyDraft } from "@cpq-platform/engine";
import { and, eq, gt, isNull } from "drizzle-orm";
import { requireScope } from "./api.ts";
import { type ApiKeyPrincipal, type ApiScope, apiKeyService } from "./api-keys.ts";
import { capabilityService } from "./capabilities.ts";
import { productInUse } from "./configurators.ts";
import { type ServiceContext, ServiceError } from "./context.ts";
import { type DraftView, modelService } from "./models.ts";

const { products } = schema;

/** The scopes the MCP server serves; a key needs at least one of them. */
export const MCP_SCOPES = ["configure", "models:draft"] as const satisfies readonly ApiScope[];

/** A key's principal on the MCP door: every audit entry it leaves says `mcp`. */
export const mcpPrincipal = (who: ApiKeyPrincipal): ApiKeyPrincipal => ({ ...who, channel: "mcp" });

/** The context a key changes drafts with: a modeller's, on the `mcp` channel. Only the tools below use it. */
function draftContext(who: ApiKeyPrincipal): ServiceContext {
  requireScope(who, "models:draft");
  return { organizationId: who.organizationId, userId: who.userId ?? who.keyId, role: "modeler", channel: "mcp" };
}

async function productOf(db: Db, ctx: ServiceContext, key: string) {
  const [p] = await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
    tx
      .select({ id: products.id, key: products.key, name: products.name })
      .from(products)
      .where(and(eq(products.key, key), productInUse)),
  );
  if (!p) throw new ServiceError("not_found", "product not found", { field: "product" });
  return p;
}

const draftOut = (product: { id: string; key: string; name: string }, d: DraftView) => ({
  product,
  draft: {
    number: d.number,
    status: d.status,
    changes: d.commandCount,
    can_undo: d.commandCount > 0,
    publishable: d.publishable,
    diagnostics: d.diagnostics,
  },
  document: d.document,
});

/**
 * ADR 0019 decision 5: an OAuth access token from /oauth/consent (board B15). Better Auth's OAuth provider keeps it
 * hashed (SHA-256, base64url). It acts for the person who approved it, in the organization they picked (the
 * consent's reference), with `configure` only, while it is unexpired and unrevoked, the agent is not disabled,
 * the sign-in it came from still holds and the person is still a member.
 */
async function oauthPrincipal(db: Db, token: string): Promise<ApiKeyPrincipal> {
  const refused = new ServiceError("forbidden", "invalid access token");
  const hash = createHash("sha256").update(token).digest("base64url");
  const { oauthAccessToken, oauthClient, member, session } = schema;
  const [row] = await db
    .select({
      clientId: oauthAccessToken.clientId,
      clientName: oauthClient.name,
      userId: oauthAccessToken.userId,
      organizationId: oauthAccessToken.referenceId,
      scopes: oauthAccessToken.scopes,
      sessionId: oauthAccessToken.sessionId,
      disabled: oauthClient.disabled,
    })
    .from(oauthAccessToken)
    .innerJoin(oauthClient, eq(oauthClient.clientId, oauthAccessToken.clientId))
    .where(
      and(
        eq(oauthAccessToken.token, hash),
        isNull(oauthAccessToken.revoked),
        gt(oauthAccessToken.expiresAt, new Date()),
      ),
    )
    .limit(1);
  if (!row?.userId || !row.organizationId || row.disabled) throw refused;
  if (row.sessionId) {
    const [open] = await db
      .select({ id: session.id })
      .from(session)
      .where(and(eq(session.id, row.sessionId), gt(session.expiresAt, new Date())));
    if (!open) throw refused;
  }
  const [membership] = await db
    .select({ id: member.id })
    .from(member)
    .where(and(eq(member.userId, row.userId), eq(member.organizationId, row.organizationId)));
  if (!membership) throw refused;
  if (!(await capabilityService.enabled(db, row.organizationId, "api"))) throw refused;
  return {
    // The agent's own budget, per person: the rate window and the audit's "via" name it.
    keyId: `oauth:${row.clientId}:${row.userId}`,
    name: row.clientName ?? row.clientId,
    organizationId: row.organizationId,
    // Only `configure` reaches the tools: drafts stay with API keys that carry `models:draft`.
    scopes: row.scopes.filter((s) => s === "configure"),
    environment: "live",
    userId: row.userId,
  };
}

export const mcpService = {
  /**
   * Who an MCP request is: the key from the Authorization header, on the `mcp` channel. Refuses (`forbidden`) a
   * missing, unknown or revoked key, and a key with none of the MCP scopes.
   */
  async authenticate(db: Db, header: string | null | undefined): Promise<ApiKeyPrincipal> {
    const bearer = /^Bearer\s+(\S+)$/i.exec(header ?? "")?.[1];
    // An API key starts with cpq_; anything else is an OAuth access token (board B15).
    const who =
      bearer && !bearer.startsWith("cpq_")
        ? await oauthPrincipal(db, bearer)
        : await apiKeyService.authenticate(db, header);
    if (!MCP_SCOPES.some((s) => who.scopes.includes(s)))
      throw new ServiceError("forbidden", "this key has no MCP permission", {
        reason: "scope",
        scope: MCP_SCOPES.join(" or "),
      });
    // The whole MCP door, not only the draft's changes: with MCP switched off for the organization (F2.10), no tool answers.
    await capabilityService.require(db, who.organizationId, "mcp");
    return mcpPrincipal(who);
  },

  /** The product's draft: its document, whether the engine finds it publishable, and what it reports. */
  async getDraft(db: Db, who: ApiKeyPrincipal, key: string) {
    const ctx = draftContext(who);
    const product = await productOf(db, ctx, key);
    return draftOut(product, await modelService.getDraft(db, ctx, product.id));
  },

  /** One change to the draft, checked by the engine: the same door as the editor and eve (channel `mcp`). */
  async changeDraft(db: Db, who: ApiKeyPrincipal, key: string, command: unknown) {
    const ctx = draftContext(who);
    const product = await productOf(db, ctx, key);
    return draftOut(product, await modelService.applyCommand(db, ctx, product.id, command));
  },

  /** Takes off the draft's last change, whoever made it, as the editor's Undo does. */
  async undo(db: Db, who: ApiKeyPrincipal, key: string) {
    const ctx = draftContext(who);
    const product = await productOf(db, ctx, key);
    return draftOut(product, await modelService.undo(db, ctx, product.id));
  },

  /** The engine on the draft for `selections`, today: what a configuration would get if the draft were published. */
  async simulate(db: Db, who: ApiKeyPrincipal, key: string, selections: unknown) {
    const ctx = draftContext(who);
    const product = await productOf(db, ctx, key);
    const r = await modelService.simulate(db, ctx, product.id, selections);
    return { product, draft: r.draft, selections: r.selections, simulation: r.simulation };
  },

  /** The product's test cases on the draft: a review is refused while one fails. */
  async runTests(db: Db, who: ApiKeyPrincipal, key: string) {
    const ctx = draftContext(who);
    const product = await productOf(db, ctx, key);
    const results = await modelService.runTests(db, ctx, product.id);
    return {
      product,
      passed: results.filter((t) => t.result.passed).length,
      total: results.length,
      tests: results.map((t) => ({ name: t.name, passed: t.result.passed, result: t.result })),
    };
  },
  /**
   * Governance (F6.3.4): what changed between two states of a product. `from` and `to` are version numbers or
   * "draft"; by default the draft against the latest published version (or an empty model, before the first).
   */
  async compare(db: Db, who: ApiKeyPrincipal, key: string, q: { from?: number | "draft"; to?: number | "draft" }) {
    const ctx = draftContext(who);
    const product = await productOf(db, ctx, key);
    const versions = await modelService.listVersions(db, ctx, product.id);
    const state = async (at: number | "draft" | undefined, fallback: "draft" | "latest") => {
      const which = at ?? (fallback === "draft" ? "draft" : versions[0]?.number);
      if (which === undefined) return { label: null, document: null as DraftDocument | null };
      if (which === "draft")
        return { label: "draft", document: (await modelService.getDraft(db, ctx, product.id)).document };
      const v = versions.find((x) => x.number === which);
      if (!v) throw new ServiceError("not_found", `version ${which} not found`, { field: "version" });
      return { label: which, document: (await modelService.getVersion(db, ctx, v.id)).document };
    };
    const to = await state(q.to, "draft");
    const from = await state(q.from, "latest");
    const after = to.document as DraftDocument;
    const before = from.document ?? emptyDraft(after.model.id, after.model.label);
    return { product, from: from.label, to: to.label, diff: diffVersions(before, after) };
  },

  /**
   * Governance (F6.3.4): asks for the draft's review, as the editor's button does. The engine must find it
   * publishable and every test must pass; a person then approves it (never the key) and publishes it.
   */
  async requestReview(db: Db, who: ApiKeyPrincipal, key: string) {
    const ctx = draftContext(who);
    const product = await productOf(db, ctx, key);
    return draftOut(product, await modelService.requestReview(db, ctx, product.id));
  },
};
