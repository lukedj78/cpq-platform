/**
 * The platform's settings (boards P21-P26): one section a page of the console's Impostazioni. Reading takes
 * settings:read, saving settings:update; every save lands in the platform's register with the fields it changed.
 * A section not saved yet reads as its defaults.
 */
import { type Db, schema } from "@cpq-platform/db";
import { eq } from "drizzle-orm";
import { ServiceError } from "./context.ts";
import { assertPlatform, type PlatformContext } from "./platform.ts";
import { platformAuditService } from "./platform-audit.ts";

const { platformSettings, user } = schema;

export const platformLocales = ["it", "en"] as const;
/** The time zones the console offers: where the first customers work. */
export const platformTimeZones = [
  "Europe/Rome",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Europe/Madrid",
  "UTC",
] as const;

/** Board P21. */
export interface GeneralSettings {
  productName: string;
  defaultLocale: (typeof platformLocales)[number];
  timeZone: (typeof platformTimeZones)[number];
  supportEmail: string;
  statusPageUrl: string;
}

export const generalDefaults: GeneralSettings = {
  productName: "CPQ Platform",
  defaultLocale: "it",
  timeZone: "Europe/Rome",
  supportEmail: "",
  statusPageUrl: "",
};

export interface SettingsSnapshot<T> {
  values: T;
  updatedAt: Date | null;
  updatedByName: string | null;
}

const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isHttpUrl(v: string) {
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/** The general section's values, checked field by field; the first wrong one is the error. */
export function parseGeneral(input: Record<string, unknown>): GeneralSettings {
  const str = (k: string) => (typeof input[k] === "string" ? (input[k] as string).trim() : "");
  const productName = str("productName");
  if (!productName || productName.length > 60) throw new ServiceError("invalid", "productName");
  const defaultLocale = str("defaultLocale");
  if (!(platformLocales as readonly string[]).includes(defaultLocale))
    throw new ServiceError("invalid", "defaultLocale");
  const timeZone = str("timeZone");
  if (!(platformTimeZones as readonly string[]).includes(timeZone)) throw new ServiceError("invalid", "timeZone");
  const supportEmail = str("supportEmail");
  if (supportEmail && !email.test(supportEmail)) throw new ServiceError("invalid", "supportEmail");
  const statusPageUrl = str("statusPageUrl");
  if (statusPageUrl && !isHttpUrl(statusPageUrl)) throw new ServiceError("invalid", "statusPageUrl");
  return {
    productName,
    defaultLocale: defaultLocale as GeneralSettings["defaultLocale"],
    timeZone: timeZone as GeneralSettings["timeZone"],
    supportEmail,
    statusPageUrl,
  };
}

async function read(db: Db, section: string) {
  const [row] = await db
    .select({
      values: platformSettings.values,
      updatedAt: platformSettings.updatedAt,
      by: user.name,
      email: user.email,
    })
    .from(platformSettings)
    .leftJoin(user, eq(user.id, platformSettings.updatedBy))
    .where(eq(platformSettings.section, section));
  return row ?? null;
}

export const platformSettingsService = {
  async general(db: Db, ctx: PlatformContext): Promise<SettingsSnapshot<GeneralSettings>> {
    assertPlatform(ctx, { settings: ["read"] });
    const row = await read(db, "general");
    return {
      values: { ...generalDefaults, ...(row?.values as Partial<GeneralSettings> | undefined) },
      updatedAt: row?.updatedAt ?? null,
      updatedByName: row ? row.by || row.email || null : null,
    };
  },

  /** Saves the general section; records which fields changed. Returns the new snapshot. */
  async updateGeneral(
    db: Db,
    ctx: PlatformContext,
    input: Record<string, unknown>,
    now = new Date(),
  ): Promise<SettingsSnapshot<GeneralSettings>> {
    assertPlatform(ctx, { settings: ["update"] });
    const next = parseGeneral(input);
    const before = (await this.general(db, ctx)).values;
    const changed = (Object.keys(next) as (keyof GeneralSettings)[]).filter((k) => next[k] !== before[k]);
    await db.transaction(async (tx) => {
      await tx
        .insert(platformSettings)
        .values({ section: "general", values: { ...next }, updatedBy: ctx.userId, updatedAt: now })
        .onConflictDoUpdate({
          target: platformSettings.section,
          set: { values: { ...next }, updatedBy: ctx.userId, updatedAt: now },
        });
      if (changed.length)
        await platformAuditService.record(
          tx,
          { actorId: ctx.userId, action: "settings.update", details: { section: "general", fields: changed } },
          now,
        );
    });
    return this.general(db, ctx);
  },
};
