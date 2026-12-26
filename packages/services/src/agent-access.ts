import { type Db, schema, withTenant } from "@cpq-platform/db";
import { and, desc, eq, isNull, max, sql } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { personLabel } from "./people.ts";

/** One agent a person let into this organization through MCP (ADR 0019 decision 5, board B15). */
export interface AgentAccessView {
  /** The consent's id: what «Revoca» takes away. */
  id: string;
  agent: string;
  person: { id: string | null; name: string | null };
  scopes: string[];
  createdAt: Date;
  /** The last token the agent was given, when it had one. */
  lastUsedAt: Date | null;
}

/**
 * F6.3.6: the agents (Claude Code, Codex…) that people of the organization authorized on /oauth/consent, and their
 * revocation. Owners and admins, as API keys (F6.1). Better Auth's OAuth tables carry the organization as the
 * consent's and the tokens' reference; they have no tenant column, so every read and write names it.
 */
export const agentAccessService = {
  async list(db: Db, ctx: ServiceContext): Promise<AgentAccessView[]> {
    assertCan(ctx, "apiKey:manage");
    const { oauthConsent, oauthClient, oauthAccessToken, user } = schema;
    const used = db
      .select({
        clientId: oauthAccessToken.clientId,
        userId: oauthAccessToken.userId,
        at: max(oauthAccessToken.createdAt).as("at"),
      })
      .from(oauthAccessToken)
      .where(eq(oauthAccessToken.referenceId, ctx.organizationId))
      .groupBy(oauthAccessToken.clientId, oauthAccessToken.userId)
      .as("used");
    const rows = await db
      .select({
        id: oauthConsent.id,
        agent: sql<string>`coalesce(${oauthClient.name}, ${oauthConsent.clientId})`,
        personId: oauthConsent.userId,
        personName: personLabel,
        scopes: oauthConsent.scopes,
        createdAt: oauthConsent.createdAt,
        lastUsedAt: used.at,
      })
      .from(oauthConsent)
      .innerJoin(oauthClient, eq(oauthClient.clientId, oauthConsent.clientId))
      .leftJoin(user, eq(user.id, oauthConsent.userId))
      .leftJoin(used, and(eq(used.clientId, oauthConsent.clientId), eq(used.userId, oauthConsent.userId)))
      .where(eq(oauthConsent.referenceId, ctx.organizationId))
      // Board C40: the latest first.
      .orderBy(desc(oauthConsent.createdAt));
    return rows.map(({ personId, personName, lastUsedAt, ...r }) => ({
      ...r,
      person: { id: personId, name: personName },
      lastUsedAt: lastUsedAt ? new Date(lastUsedAt) : null,
    }));
  },

  /**
   * Takes the agent out: its consent goes, and every token it holds for that person in this organization stops at
   * once. The agent can ask again, and the person decides again on /oauth/consent.
   */
  async revoke(db: Db, ctx: ServiceContext, id: string): Promise<void> {
    assertCan(ctx, "apiKey:manage");
    const { oauthConsent, oauthClient, oauthAccessToken, oauthRefreshToken } = schema;
    await withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
      const [row] = await tx
        .delete(oauthConsent)
        .where(and(eq(oauthConsent.id, id), eq(oauthConsent.referenceId, ctx.organizationId)))
        .returning({ clientId: oauthConsent.clientId, userId: oauthConsent.userId });
      if (!row) throw new ServiceError("not_found", "agent access not found");
      const whose = (t: typeof oauthAccessToken | typeof oauthRefreshToken) =>
        and(
          eq(t.clientId, row.clientId),
          eq(t.referenceId, ctx.organizationId),
          row.userId ? eq(t.userId, row.userId) : isNull(t.userId),
          isNull(t.revoked),
        );
      await tx.update(oauthAccessToken).set({ revoked: new Date() }).where(whose(oauthAccessToken));
      await tx.update(oauthRefreshToken).set({ revoked: new Date() }).where(whose(oauthRefreshToken));
      const [client] = await tx
        .select({ name: oauthClient.name })
        .from(oauthClient)
        .where(eq(oauthClient.clientId, row.clientId));
      await recordAudit(tx, ctx, {
        action: "agent.revoked",
        subject: { type: "agent", id: row.clientId, label: client?.name ?? row.clientId },
        details: { person: row.userId },
      });
    });
  },
};
