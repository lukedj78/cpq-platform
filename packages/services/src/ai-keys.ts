/**
 * Each organization's own key to an AI provider (BYOK, board C14, roadmap F4.1.4): eve runs on the organization's
 * account with that provider instead of the platform's. Owners and admins save, replace or remove it; nobody reads it
 * back. The page gets the provider, the last four characters and when it changed; only eve's model, on the server,
 * gets the key itself, and only for the organization it belongs to. Every change lands in the activity register,
 * never with the key.
 */
import { type Db, schema, withTenant } from "@cpq-platform/db";
import { and, eq } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { boxKey, open, seal } from "./secret-box.ts";

const { aiKeys, user } = schema;

/** The providers an organization can bring a key for. Anthropic first (Luca, 2026-12-24); more come as data here. */
export const aiProviders = ["anthropic"] as const;
export type AiProvider = (typeof aiProviders)[number];

/** What a provider's keys look like: enough to catch a pasted wrong value, never a check that the key works. */
const keyShape: Record<AiProvider, RegExp> = {
  anthropic: /^sk-ant-[A-Za-z0-9_-]{20,300}$/,
};

export interface AiKeyInfo {
  provider: AiProvider;
  last4: string;
  updatedAt: Date;
  updatedByName: string | null;
}

const boundTo = (organizationId: string, provider: AiProvider) => `ai_keys:${organizationId}:${provider}`;

function provider(v: unknown): AiProvider {
  if (!aiProviders.includes(v as AiProvider))
    throw new ServiceError("invalid", "no such provider", { field: "provider" });
  return v as AiProvider;
}

export const aiKeysService = {
  /** Settings > AI (C14): which providers have a key, and its last four characters. */
  async list(db: Db, ctx: ServiceContext): Promise<AiKeyInfo[]> {
    assertCan(ctx, "ai:manage");
    return withTenant(db, ctx, async (tx) => {
      const rows = await tx
        .select({ provider: aiKeys.provider, last4: aiKeys.last4, updatedAt: aiKeys.updatedAt, name: user.name })
        .from(aiKeys)
        .leftJoin(user, eq(user.id, aiKeys.updatedBy));
      return rows.map((r) => ({
        provider: r.provider as AiProvider,
        last4: r.last4,
        updatedAt: r.updatedAt,
        updatedByName: r.name,
      }));
    });
  },

  /** Saves or replaces the organization's key for a provider. `secret` is EVE_KEYS_SECRET. */
  async set(
    db: Db,
    ctx: ServiceContext,
    input: { provider: unknown; key: unknown },
    secret: string | undefined,
    now = new Date(),
  ): Promise<AiKeyInfo> {
    assertCan(ctx, "ai:manage");
    const p = provider(input.provider);
    const key = typeof input.key === "string" ? input.key.trim() : "";
    if (!keyShape[p].test(key))
      throw new ServiceError("invalid", "this is not a key of the provider", { field: "key" });
    const ciphertext = seal(boxKey(secret), key, boundTo(ctx.organizationId, p));
    const last4 = key.slice(-4);
    await withTenant(db, ctx, async (tx) => {
      await tx
        .insert(aiKeys)
        .values({
          organizationId: ctx.organizationId,
          provider: p,
          ciphertext,
          last4,
          updatedBy: ctx.userId,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [aiKeys.organizationId, aiKeys.provider],
          set: { ciphertext, last4, updatedBy: ctx.userId, updatedAt: now },
        });
      await recordAudit(tx, ctx, {
        action: "ai_key.set",
        subject: { type: "organization", id: ctx.organizationId },
        details: { provider: p },
      });
    });
    return { provider: p, last4, updatedAt: now, updatedByName: null };
  },

  async remove(db: Db, ctx: ServiceContext, input: { provider: unknown }): Promise<void> {
    assertCan(ctx, "ai:manage");
    const p = provider(input.provider);
    await withTenant(db, ctx, async (tx) => {
      const gone = await tx
        .delete(aiKeys)
        .where(and(eq(aiKeys.organizationId, ctx.organizationId), eq(aiKeys.provider, p)))
        .returning({ provider: aiKeys.provider });
      if (gone.length === 0) throw new ServiceError("not_found", "no key for this provider");
      await recordAudit(tx, ctx, {
        action: "ai_key.removed",
        subject: { type: "organization", id: ctx.organizationId },
        details: { provider: p },
      });
    });
  },

  /** Whether the organization has a key for a provider: the app offers eve to it even with no platform model. */
  async has(db: Db, organizationId: string, p: AiProvider): Promise<boolean> {
    const rows = await withTenant(db, { organizationId }, (tx) =>
      tx
        .select({ provider: aiKeys.provider })
        .from(aiKeys)
        .where(and(eq(aiKeys.organizationId, organizationId), eq(aiKeys.provider, p))),
    );
    return rows.length > 0;
  },

  /**
   * The organization's key for a provider, for eve's model call on the server only: never returned to a page, never
   * logged. Null when there is none, or when it no longer opens (another EVE_KEYS_SECRET): the page then asks for it
   * again.
   */
  async keyFor(db: Db, organizationId: string, p: AiProvider, secret: string | undefined): Promise<string | null> {
    const [row] = await withTenant(db, { organizationId }, (tx) =>
      tx
        .select({ ciphertext: aiKeys.ciphertext })
        .from(aiKeys)
        .where(and(eq(aiKeys.organizationId, organizationId), eq(aiKeys.provider, p))),
    );
    if (!row) return null;
    return open(boxKey(secret), row.ciphertext, boundTo(organizationId, p));
  },
};
