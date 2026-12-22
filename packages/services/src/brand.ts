/**
 * The organization's brand (white label, board C38, roadmap F2.13): colours, typeface, corners and where the brand
 * applies. The brand is data the app and the documents read to look like the organization; it never reaches the
 * engine, so models, prices and rules compute the same whatever the brand.
 */
import { type Db, schema, withTenant } from "@cpq-platform/db";
import { recordAudit } from "./audit.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";

const { brandSettings } = schema;

/** The typefaces board C38 offers: the platform's own (Geist) and a few Google Fonts that read well in an app. */
export const brandFonts = ["geist", "inter", "ibm-plex-sans", "source-sans-3", "work-sans"] as const;
export type BrandFont = (typeof brandFonts)[number];

/** Corner radius in px: square, slight, rounded (the platform's), soft. */
export const brandRadii = [0, 4, 8, 12] as const;
export type BrandRadius = (typeof brandRadii)[number];

/** WCAG AA for normal text: the primary colour carries white text on buttons and the active menu item. */
export const MIN_CONTRAST = 4.5;

export interface BrandSettings {
  /** #RRGGBB, or null for the platform's colour. */
  primary: string | null;
  accent: string | null;
  font: BrandFont;
  radius: BrandRadius;
  /** Where the brand applies (C38 "Dove si usa"). */
  app: boolean;
  documents: boolean;
  widget: boolean;
  /** Hide "with [platform]" in emails, the quote PDF and the widget. */
  hidePlatformName: boolean;
  /** The logos' public addresses (https), or null for the organization's name in their place. */
  logoLight: string | null;
  logoDark: string | null;
  icon: string | null;
}

/** The three pictures C38 takes: the logo on light and on dark grounds, and the square icon. */
export const brandLogos = ["logoLight", "logoDark", "icon"] as const;
export type BrandLogo = (typeof brandLogos)[number];

export const brandDefaults: BrandSettings = {
  primary: null,
  accent: null,
  font: "geist",
  radius: 8,
  app: true,
  documents: true,
  widget: true,
  hidePlatformName: false,
  logoLight: null,
  logoDark: null,
  icon: null,
};

const HEX = /^#[0-9a-f]{6}$/;

/** A logo's address: an https URL (the file store's), never a script or a data URL. */
function picture(v: unknown, field: string): string | null {
  if (v === null || v === undefined || v === "") return null;
  const raw = String(v).trim();
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new ServiceError("invalid", `${field} is not an address`, { field });
  }
  if (url.protocol !== "https:" || raw.length > 500)
    throw new ServiceError("invalid", `${field} must be an https address`, { field });
  return url.toString();
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The WCAG contrast ratio between two #RRGGBB colours, rounded down to one decimal. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return Math.floor(((hi + 0.05) / (lo + 0.05)) * 10) / 10;
}

function colour(v: unknown, field: string): string | null {
  if (v === null || v === undefined || v === "") return null;
  const c = String(v).trim().toLowerCase();
  if (!HEX.test(c)) throw new ServiceError("invalid", `${field} is not a #RRGGBB colour`, { field });
  return c;
}

/** Checks a brand as the form sends it. The primary colour must carry white text (C38 state Er). */
export function parseBrand(input: Partial<Record<keyof BrandSettings, unknown>>): BrandSettings {
  const primary = colour(input.primary, "primary");
  if (primary) {
    const ratio = contrast(primary, "#ffffff");
    if (ratio < MIN_CONTRAST)
      throw new ServiceError("invalid", `primary has contrast ${ratio}:1 with white text`, {
        field: "primary",
        ratio,
      });
  }
  const font = input.font ?? brandDefaults.font;
  if (!brandFonts.includes(font as BrandFont)) throw new ServiceError("invalid", `no font ${font}`, { field: "font" });
  const radius = Number(input.radius ?? brandDefaults.radius);
  if (!brandRadii.includes(radius as BrandRadius))
    throw new ServiceError("invalid", `corners are ${brandRadii.join(", ")} px`, { field: "radius" });
  const flag = (k: "app" | "documents" | "widget" | "hidePlatformName") =>
    input[k] === undefined ? brandDefaults[k] : input[k] === true;
  return {
    primary,
    accent: colour(input.accent, "accent"),
    font: font as BrandFont,
    radius: radius as BrandRadius,
    app: flag("app"),
    documents: flag("documents"),
    widget: flag("widget"),
    hidePlatformName: flag("hidePlatformName"),
    logoLight: picture(input.logoLight, "logoLight"),
    logoDark: picture(input.logoDark, "logoDark"),
    icon: picture(input.icon, "icon"),
  };
}

/** A stored row read leniently: a value that no longer parses falls back to the default, never breaks a page. */
function stored(values: Record<string, unknown> | undefined): BrandSettings {
  if (!values) return { ...brandDefaults };
  const out = { ...brandDefaults };
  for (const k of Object.keys(brandDefaults) as (keyof BrandSettings)[]) {
    try {
      Object.assign(out, { [k]: parseBrand({ ...brandDefaults, [k]: values[k] })[k] });
    } catch {
      // keep the default
    }
  }
  return out;
}

async function load(db: Db, organizationId: string): Promise<BrandSettings> {
  return withTenant(db, { organizationId }, async (tx) => {
    const [row] = await tx.select({ values: brandSettings.values }).from(brandSettings);
    return stored(row?.values);
  });
}

export const brandService = {
  /** Settings > Brand (C38): owners and admins. */
  async read(db: Db, ctx: ServiceContext): Promise<BrandSettings> {
    assertCan(ctx, "brand:manage");
    return load(db, ctx.organizationId);
  },

  /** What a member's app, a document or the widget wear: the saved brand, whoever asks. */
  async of(db: Db, organizationId: string): Promise<BrandSettings> {
    return load(db, organizationId);
  },

  async update(
    db: Db,
    ctx: ServiceContext,
    input: Partial<Record<keyof BrandSettings, unknown>>,
    now = new Date(),
  ): Promise<BrandSettings> {
    assertCan(ctx, "brand:manage");
    const values = parseBrand(input);
    await withTenant(db, ctx, async (tx) => {
      await tx
        .insert(brandSettings)
        .values({ organizationId: ctx.organizationId, values: { ...values }, updatedBy: ctx.userId, updatedAt: now })
        .onConflictDoUpdate({
          target: brandSettings.organizationId,
          set: { values: { ...values }, updatedBy: ctx.userId, updatedAt: now },
        });
      await recordAudit(tx, ctx, {
        action: "brand.changed",
        subject: { type: "organization", id: ctx.organizationId },
        details: { primary: values.primary, accent: values.accent, font: values.font, radius: values.radius },
      });
    });
    return values;
  },

  /** A logo just stored (or null to take it away): the rest of the brand stays as saved. */
  async setLogo(
    db: Db,
    ctx: ServiceContext,
    which: BrandLogo,
    url: string | null,
    now = new Date(),
  ): Promise<BrandSettings> {
    assertCan(ctx, "brand:manage");
    if (!brandLogos.includes(which)) throw new ServiceError("invalid", `no logo ${which}`, { field: "logo" });
    const values = { ...(await load(db, ctx.organizationId)), [which]: picture(url, which) };
    await withTenant(db, ctx, async (tx) => {
      await tx
        .insert(brandSettings)
        .values({ organizationId: ctx.organizationId, values: { ...values }, updatedBy: ctx.userId, updatedAt: now })
        .onConflictDoUpdate({
          target: brandSettings.organizationId,
          set: { values: { ...values }, updatedBy: ctx.userId, updatedAt: now },
        });
      await recordAudit(tx, ctx, {
        action: "brand.changed",
        subject: { type: "organization", id: ctx.organizationId },
        details: { logo: which, removed: url === null },
      });
    });
    return values;
  },
};
