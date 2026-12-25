import { type Db, schema } from "@cpq-platform/db";
import { describe, expect, it } from "vitest";
import { agentAccessService as a } from "../src/agent-access.ts";
import { auditService } from "../src/audit.ts";
import { code, ctx, owner, sales, setup } from "./harness.ts";

const at = new Date("2026-12-20T09:00:00Z");
const later = new Date("2099-01-01T00:00:00Z");

/** Claude Code, approved by a person on /oauth/consent for one organization, holding a token and a refresh token. */
async function authorize(db: Db, organizationId = "org-a", userId = "u-marco") {
  await db
    .insert(schema.user)
    .values({
      id: userId,
      name: "Marco Bianchi",
      email: `${userId}@example.test`,
      emailVerified: true,
      createdAt: at,
      updatedAt: at,
    })
    .onConflictDoNothing();
  await db
    .insert(schema.oauthClient)
    .values({ id: "c1", clientId: "claude-code", name: "Claude Code", redirectUris: ["http://localhost/cb"] })
    .onConflictDoNothing();
  const [consent] = await db
    .insert(schema.oauthConsent)
    .values({
      id: `consent-${organizationId}`,
      clientId: "claude-code",
      userId,
      referenceId: organizationId,
      scopes: ["configure"],
      createdAt: at,
      updatedAt: at,
    })
    .returning();
  const [refresh] = await db
    .insert(schema.oauthRefreshToken)
    .values({
      id: `r-${organizationId}`,
      token: `refresh-${organizationId}`,
      clientId: "claude-code",
      userId,
      referenceId: organizationId,
      scopes: ["configure"],
      expiresAt: later,
      createdAt: at,
    })
    .returning();
  await db.insert(schema.oauthAccessToken).values({
    id: `t-${organizationId}`,
    token: `access-${organizationId}`,
    clientId: "claude-code",
    userId,
    referenceId: organizationId,
    refreshId: refresh?.id,
    scopes: ["configure"],
    expiresAt: later,
    createdAt: at,
  });
  return consent?.id as string;
}

describe("authorized agents (F6.3.6)", () => {
  it("lists the agents people let into this organization, with who, what and when last used", async () => {
    const db = await setup();
    await authorize(db);
    await authorize(db, "org-b");
    expect(await a.list(db, owner)).toEqual([
      {
        id: "consent-org-a",
        agent: "Claude Code",
        person: { id: "u-marco", name: "Marco Bianchi" },
        scopes: ["configure"],
        createdAt: at,
        lastUsedAt: at,
      },
    ]);
  });

  it("revokes an agent: its consent goes, its tokens stop, the audit says so", async () => {
    const db = await setup();
    const id = await authorize(db);
    await authorize(db, "org-b");
    await a.revoke(db, owner, id);
    expect(await a.list(db, owner)).toEqual([]);
    const tokens = await db.select().from(schema.oauthAccessToken);
    const refresh = await db.select().from(schema.oauthRefreshToken);
    expect(tokens.find((t) => t.referenceId === "org-a")?.revoked).toBeInstanceOf(Date);
    expect(refresh.find((t) => t.referenceId === "org-a")?.revoked).toBeInstanceOf(Date);
    // The same agent in another organization keeps its access.
    expect(tokens.find((t) => t.referenceId === "org-b")?.revoked).toBeNull();
    const log = await auditService.list(db, owner, {});
    expect(log.rows[0]).toMatchObject({ action: "agent.revoked", subjectLabel: "Claude Code" });
    expect(await code(a.revoke(db, owner, id))).toBe("not_found");
  });

  it("keeps agents to their organization and to owners and admins", async () => {
    const db = await setup();
    const id = await authorize(db);
    expect(await code(a.list(db, sales))).toBe("forbidden");
    expect(await code(a.revoke(db, sales, id))).toBe("forbidden");
    expect(await code(a.revoke(db, ctx("u-other", "owner", "org-b"), id))).toBe("not_found");
    expect(await a.list(db, owner)).toHaveLength(1);
  });
});
