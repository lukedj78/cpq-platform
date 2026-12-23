/**
 * API keys (board C5, roadmap F6.1, ADR 0019). An organization's owners and admins make keys for their
 * systems and for agents over MCP. A key is shown once; only its SHA-256 is stored. A request proves who
 * it is with `Authorization: Bearer cpq_live_…`, and `apiKeyService.verify` returns the key's organization
 * and scopes, or refuses.
 */
import { createHash, randomBytes } from "node:crypto";
import { type ApiKeyEnvironment, type Db, schema, withTenant } from "@cpq-platform/db";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { capabilityService } from "./capabilities.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { personLabel } from "./people.ts";

const { apiKeys } = schema;

/**
 * What a key may do. Each feature that accepts keys adds its scope here, never reuses one for another
 * meaning. configure: read the organization's published products, validate and price a configuration, save one
 * (API v1 and MCP, ADR 0019). quotes:read: read quotes. quotes:write: issue a quote from a saved configuration
 * and record what the customer answered. requests:read: read the requests from the website's configurator.
 * integrations:write: write the external reference another system gives a quote or a request (marks it imported).
 * models:draft: over MCP only, change a product's draft as a modeller would; never review, approve or publish it.
 */
export const API_SCOPES = [
  "configure",
  "quotes:read",
  "quotes:write",
  "requests:read",
  "integrations:write",
  "models:draft",
] as const;
export type ApiScope = (typeof API_SCOPES)[number];
export const isApiScope = (s: string): s is ApiScope => (API_SCOPES as readonly string[]).includes(s);

export const API_KEY_ENVIRONMENTS = ["live", "test"] as const satisfies readonly ApiKeyEnvironment[];

/** Keys start with cpq_live_ or cpq_test_; the rest is 32 random bytes in base62 (43 characters). */
const KEY_PATTERN = /^cpq_(live|test)_[0-9A-Za-z]{43}$/;
const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
/** How much of a key the page shows: the prefix and four characters (cpq_live_7Fa2). */
const START_LENGTH = 13;

function newSecret(): string {
  let n = BigInt(`0x${randomBytes(32).toString("hex")}`);
  let out = "";
  while (out.length < 43) {
    out = BASE62[Number(n % 62n)] + out;
    n /= 62n;
  }
  return out;
}

export const hashApiKey = (key: string) => createHash("sha256").update(key).digest("hex");

export interface ApiKeyView {
  id: string;
  name: string;
  start: string;
  environment: ApiKeyEnvironment;
  scopes: string[];
  createdAt: Date;
  lastUsedAt: Date | null;
  createdBy: { id: string; name: string | null };
}

/** Who a request is, once its key is checked: the organization it acts in and what it may do. */
export interface ApiKeyPrincipal {
  keyId: string;
  name: string;
  organizationId: string;
  scopes: string[];
  environment: ApiKeyEnvironment;
  /** The door the key came through: the REST API (default) or the MCP server. Written on audit entries. */
  channel?: "api" | "mcp";
  /**
   * The person an OAuth token acts for (ADR 0019 decision 5): audit entries name them, not the agent. An API key
   * has none: the key itself is who acts.
   */
  userId?: string;
}

export interface NewApiKey {
  name: string;
  environment: ApiKeyEnvironment;
  scopes: string[];
}

function parseNew(input: NewApiKey): NewApiKey {
  const name = input.name.trim();
  if (!name || name.length > 80) throw new ServiceError("invalid", "a key needs a name of 1 to 80 characters");
  if (!API_KEY_ENVIRONMENTS.includes(input.environment)) throw new ServiceError("invalid", "unknown environment");
  const scopes = [...new Set(input.scopes)];
  if (scopes.length === 0) throw new ServiceError("invalid", "a key needs at least one permission");
  const unknown = scopes.filter((s) => !isApiScope(s));
  if (unknown.length) throw new ServiceError("invalid", `unknown permissions: ${unknown.join(", ")}`);
  return { name, environment: input.environment, scopes };
}

/** The key from an Authorization header (Bearer) or the key itself; null if it is not shaped like one. */
export function apiKeyFrom(header: string | null | undefined): string | null {
  const raw = header?.trim().replace(/^Bearer\s+/i, "") ?? "";
  return KEY_PATTERN.test(raw) ? raw : null;
}

export const apiKeyService = {
  /** Settings > API keys (C5): the organization's keys in use, oldest first. Revoked keys are gone. */
  async list(db: Db, ctx: ServiceContext): Promise<ApiKeyView[]> {
    assertCan(ctx, "apiKey:manage");
    return withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, async (tx) => {
      const rows = await tx
        .select({
          id: apiKeys.id,
          name: apiKeys.name,
          start: apiKeys.start,
          environment: apiKeys.environment,
          scopes: apiKeys.scopes,
          createdAt: apiKeys.createdAt,
          lastUsedAt: apiKeys.lastUsedAt,
          createdById: apiKeys.createdBy,
          createdByName: personLabel,
        })
        .from(apiKeys)
        .leftJoin(schema.user, eq(schema.user.id, apiKeys.createdBy))
        .where(and(eq(apiKeys.organizationId, ctx.organizationId), isNull(apiKeys.revokedAt)))
        .orderBy(asc(apiKeys.createdAt));
      return rows.map(({ createdById, createdByName, ...r }) => ({
        ...r,
        createdBy: { id: createdById, name: createdByName },
      }));
    });
  },

  /** Makes a key. The returned `key` is the only time anyone sees it: the page shows it once. */
  async create(db: Db, ctx: ServiceContext, input: NewApiKey): Promise<{ key: string; view: ApiKeyView }> {
    assertCan(ctx, "apiKey:manage");
    await capabilityService.require(db, ctx.organizationId, "api");
    const k = parseNew(input);
    const key = `cpq_${k.environment}_${newSecret()}`;
    return withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
      const [row] = await tx
        .insert(apiKeys)
        .values({
          organizationId: ctx.organizationId,
          name: k.name,
          start: key.slice(0, START_LENGTH),
          keyHash: hashApiKey(key),
          environment: k.environment,
          scopes: k.scopes,
          createdBy: ctx.userId,
        })
        .returning();
      if (!row) throw new Error("api key not created");
      await recordAudit(tx, ctx, {
        action: "api_key.created",
        subject: { type: "api_key", id: row.id, label: row.name },
        details: { start: row.start, environment: row.environment, scopes: row.scopes },
      });
      const [who] = await tx.select({ name: personLabel }).from(schema.user).where(eq(schema.user.id, ctx.userId));
      return {
        key,
        view: {
          id: row.id,
          name: row.name,
          start: row.start,
          environment: row.environment,
          scopes: row.scopes,
          createdAt: row.createdAt,
          lastUsedAt: row.lastUsedAt,
          createdBy: { id: ctx.userId, name: who?.name ?? null },
        },
      };
    });
  },

  /** Revokes a key: from the next request on, it no longer works. The row stays, for the register. */
  async revoke(db: Db, ctx: ServiceContext, id: string): Promise<void> {
    assertCan(ctx, "apiKey:manage");
    await withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
      const [row] = await tx
        .update(apiKeys)
        .set({ revokedAt: sql`now()`, revokedBy: ctx.userId })
        .where(and(eq(apiKeys.id, id), eq(apiKeys.organizationId, ctx.organizationId), isNull(apiKeys.revokedAt)))
        .returning({ id: apiKeys.id, name: apiKeys.name, start: apiKeys.start });
      if (!row) throw new ServiceError("not_found", "api key not found");
      await recordAudit(tx, ctx, {
        action: "api_key.revoked",
        subject: { type: "api_key", id: row.id, label: row.name },
        details: { start: row.start },
      });
    });
  },

  /**
   * Who a request's key is (the Authorization header, or the key), whatever its scopes. Refuses with
   * `forbidden` for a missing, unknown or revoked key, without saying which. Marks the key used.
   */
  async authenticate(db: Db, header: string | null | undefined): Promise<ApiKeyPrincipal> {
    const key = apiKeyFrom(header);
    const refused = new ServiceError("forbidden", "invalid API key");
    if (!key) throw refused;
    // node-postgres and PGlite both answer with { rows }.
    const result = (await db.execute(sql`select * from api_key_resolve(${hashApiKey(key)})`)) as unknown as {
      rows: { id: string; organization_id: string; name: string; scopes: string[]; environment: ApiKeyEnvironment }[];
    };
    const row = result.rows[0];
    if (!row) throw refused;
    // The API switched off for the organization (F2.10): its keys stop working, and come back when it is on.
    if (!(await capabilityService.enabled(db, row.organization_id, "api"))) throw refused;
    return {
      keyId: row.id,
      name: row.name,
      organizationId: row.organization_id,
      scopes: row.scopes,
      environment: row.environment,
    };
  },

  /**
   * Checks a request's key and that it has `scope`. Refuses with `forbidden` for a missing, unknown, revoked or
   * out-of-scope key, without saying which. Marks the key used.
   */
  async verify(db: Db, header: string | null | undefined, scope: ApiScope): Promise<ApiKeyPrincipal> {
    const who = await apiKeyService.authenticate(db, header).catch(() => null);
    if (!who?.scopes.includes(scope)) throw new ServiceError("forbidden", "invalid API key");
    return who;
  },
};
