/**
 * The organization's own data (Settings > Organization, board C9): its name, VAT number and what new documents start
 * from. Kept with the organization: the name in its column, the rest in the metadata Better Auth keeps for it, where
 * onboarding (board B5) already writes the country and the currency. Only a starting value: a product, a price list or
 * a quote that exists keeps what it was made with.
 */
import { type Db, schema, withTenant } from "@cpq-platform/db";
import { and, eq, ne } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { validVat } from "./customers.ts";

const { organization, organizationSlugs } = schema;

/** An organization's address: 3 to 48 small letters, digits and hyphens, no hyphen at an end. */
export const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/;

/**
 * The organization at an address, its present one or one it had before (board C9): the widgets and links made with an
 * old address keep opening.
 */
export async function findOrganization(db: Pick<Db, "select">, slug: string) {
  const columns = { id: organization.id, name: organization.name };
  const [now] = await db.select(columns).from(organization).where(eq(organization.slug, slug));
  if (now) return now;
  const [before] = await db
    .select(columns)
    .from(organizationSlugs)
    .innerJoin(organization, eq(organization.id, organizationSlugs.organizationId))
    .where(eq(organizationSlugs.slug, slug));
  return before ?? null;
}

/** Nobody else has the address, nor had it: an old one keeps leading to who had it. `own`: the one asking. */
export async function slugFree(db: Pick<Db, "select">, slug: string, own = "") {
  const [now] = await db
    .select({ id: organization.id })
    .from(organization)
    .where(and(eq(organization.slug, slug), ne(organization.id, own)));
  const [before] = await db
    .select({ id: organizationSlugs.organizationId })
    .from(organizationSlugs)
    .where(and(eq(organizationSlugs.slug, slug), ne(organizationSlugs.organizationId, own)));
  return !now && !before;
}

export const organizationCurrencies = ["EUR", "CHF"] as const;
export type OrganizationCurrency = (typeof organizationCurrencies)[number];
export const organizationLocales = ["it", "en"] as const;
export type OrganizationLocale = (typeof organizationLocales)[number];
/** The VAT rates offered, in basis points: Italy's, Switzerland's 8,1% and none. */
export const organizationVatRates = [2200, 1000, 500, 400, 810, 0] as const;

export interface OrganizationDefaults {
  /** The language of the invitations it sends; null: the one of who sends them. */
  locale: OrganizationLocale | null;
  /** What a new product's prices are in. */
  currency: OrganizationCurrency;
  /** The VAT a new price list starts from, in basis points. */
  vatBasisPoints: number;
}

export interface OrganizationSettings extends OrganizationDefaults {
  name: string;
  slug: string;
  vatNumber: string | null;
}

export type OrganizationField = "name" | "slug" | "vatNumber" | "locale" | "currency" | "vatBasisPoints";
export type OrganizationInput = Pick<OrganizationSettings, OrganizationField>;

const wrong = (field: OrganizationField) => new ServiceError("invalid", `${field} is not valid`, { field });

function parseMetadata(raw: string | null): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const oneOf = <T>(choices: readonly T[], value: unknown): T | undefined => choices.find((c) => c === value);

/** Read leniently: a value that is missing or no longer offered is the platform's own. */
function defaultsOf(metadata: Record<string, unknown>): OrganizationDefaults {
  return {
    locale: oneOf(organizationLocales, metadata.locale) ?? null,
    currency: oneOf(organizationCurrencies, metadata.currency) ?? "EUR",
    vatBasisPoints: oneOf(organizationVatRates, metadata.vatBasisPoints) ?? 2200,
  };
}

/** An organization's own choices, read from its metadata as Better Auth stores it. */
export const organizationDefaults = (metadata: string | null) => defaultsOf(parseMetadata(metadata));

async function row(db: Pick<Db, "select">, organizationId: string) {
  const [o] = await db
    .select({ name: organization.name, slug: organization.slug, metadata: organization.metadata })
    .from(organization)
    .where(eq(organization.id, organizationId));
  return o ? { ...o, metadata: parseMetadata(o.metadata) } : null;
}

async function existing(db: Pick<Db, "select">, organizationId: string) {
  const o = await row(db, organizationId);
  if (!o) throw new ServiceError("not_found", "organization not found");
  return o;
}

const view = (o: Awaited<ReturnType<typeof existing>>): OrganizationSettings => ({
  name: o.name,
  slug: o.slug,
  vatNumber: typeof o.metadata.vatNumber === "string" ? o.metadata.vatNumber : null,
  ...defaultsOf(o.metadata),
});

export const organizationSettingsService = {
  async read(db: Db, ctx: ServiceContext): Promise<OrganizationSettings> {
    assertCan(ctx, "organization:update");
    return view(await existing(db, ctx.organizationId));
  },

  /** What a new document starts from, whoever makes it. */
  async defaults(db: Pick<Db, "select">, organizationId: string): Promise<OrganizationDefaults> {
    return defaultsOf((await row(db, organizationId))?.metadata ?? {});
  },

  /** What its quotes print under its name; null: none set. */
  async vatNumber(db: Pick<Db, "select">, organizationId: string): Promise<string | null> {
    const o = await row(db, organizationId);
    return o ? view(o).vatNumber : null;
  },

  async update(db: Db, ctx: ServiceContext, input: OrganizationInput): Promise<OrganizationSettings> {
    assertCan(ctx, "organization:update");
    const name = input.name.trim();
    if (!name || name.length > 120) throw wrong("name");
    const slug = input.slug.trim().toLowerCase();
    const vatNumber = input.vatNumber?.replace(/\s+/g, "").toUpperCase() || null;
    if (vatNumber && !validVat(vatNumber)) throw wrong("vatNumber");
    const locale = input.locale === null ? null : oneOf(organizationLocales, input.locale);
    if (locale === undefined) throw wrong("locale");
    const currency = oneOf(organizationCurrencies, input.currency);
    if (!currency) throw wrong("currency");
    const vatBasisPoints = oneOf(organizationVatRates, input.vatBasisPoints);
    if (vatBasisPoints === undefined) throw wrong("vatBasisPoints");
    return withTenant(db, ctx, async (tx) => {
      const before = await existing(tx, ctx.organizationId);
      const was = view(before);
      // An address kept as it is stays, whatever the rule was when it was chosen.
      if (slug !== was.slug) {
        if (!SLUG.test(slug)) throw wrong("slug");
        if (!(await slugFree(tx, slug, ctx.organizationId)))
          throw new ServiceError("conflict", "the address is taken", { field: "slug" });
        // Back to an address it had: it is the present one again. The one it leaves keeps leading here.
        await tx.delete(organizationSlugs).where(eq(organizationSlugs.slug, slug));
        await tx
          .insert(organizationSlugs)
          .values({ slug: was.slug, organizationId: ctx.organizationId, changedBy: ctx.userId });
      }
      const next = { name, slug, vatNumber, locale, currency, vatBasisPoints };
      const changed = (Object.keys(next) as OrganizationField[]).filter((k) => next[k] !== was[k]);
      if (!changed.length) return was;
      await tx
        .update(organization)
        .set({
          name,
          slug,
          metadata: JSON.stringify({ ...before.metadata, vatNumber, locale, currency, vatBasisPoints }),
        })
        .where(eq(organization.id, ctx.organizationId));
      await recordAudit(tx, ctx, {
        action: "organization.updated",
        subject: { type: "organization", id: ctx.organizationId, label: name },
        details: { fields: changed },
      });
      return { ...was, ...next };
    });
  },
};
