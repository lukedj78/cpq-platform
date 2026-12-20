/**
 * The platform's settings (boards P21-P26): one section a page of the console's Impostazioni. Reading takes
 * settings:read, saving settings:update; every save lands in the platform's register with the fields it changed.
 * A section not saved yet reads as its defaults.
 */
import {
  codeAttemptChoices,
  codeMinuteChoices,
  inviteDayChoices,
  type SecuritySettings,
  securityDefaults,
  sessionDayChoices,
  signUpModes,
  supportMinuteChoices,
} from "@cpq-platform/auth/security";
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

/** Board P22's section, checked field by field; the first wrong one is the error. */
export function parseSecurity(input: Record<string, unknown>): SecuritySettings {
  const pick = <T extends string | number>(k: keyof SecuritySettings, choices: readonly T[]): T => {
    const v = input[k];
    const found = choices.find((c) => String(c) === String(v));
    if (found === undefined) throw new ServiceError("invalid", k);
    return found;
  };
  const signUp = pick("signUp", signUpModes);
  const raw = Array.isArray(input.domains) ? input.domains : String(input.domains ?? "").split(/[\s,]+/);
  const domains = [...new Set(raw.map((d) => String(d).trim().toLowerCase().replace(/^@/, "")).filter(Boolean))];
  if (domains.some((d) => !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d))) throw new ServiceError("invalid", "domains");
  if (signUp === "domains" && domains.length === 0) throw new ServiceError("invalid", "domains");
  return {
    signUp,
    domains: signUp === "domains" ? domains : [],
    sessionDays: pick("sessionDays", sessionDayChoices),
    codeAttempts: pick("codeAttempts", codeAttemptChoices),
    codeMinutes: pick("codeMinutes", codeMinuteChoices),
    inviteDays: pick("inviteDays", inviteDayChoices),
    operatorPasskey: input.operatorPasskey === true || input.operatorPasskey === "on",
    supportMinutes: pick("supportMinutes", supportMinuteChoices),
  };
}

type Sections = { general: GeneralSettings; security: SecuritySettings };
const defaults: { [K in keyof Sections]: Sections[K] } = { general: generalDefaults, security: securityDefaults };
const parsers: { [K in keyof Sections]: (input: Record<string, unknown>) => Sections[K] } = {
  general: parseGeneral,
  security: parseSecurity,
};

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

async function snapshot<K extends keyof Sections>(db: Db, section: K): Promise<SettingsSnapshot<Sections[K]>> {
  const row = await read(db, section);
  return {
    values: { ...defaults[section], ...(row?.values as Partial<Sections[K]> | undefined) },
    updatedAt: row?.updatedAt ?? null,
    updatedByName: row ? row.by || row.email || null : null,
  };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export const platformSettingsService = {
  async read<K extends keyof Sections>(
    db: Db,
    ctx: PlatformContext,
    section: K,
  ): Promise<SettingsSnapshot<Sections[K]>> {
    assertPlatform(ctx, { settings: ["read"] });
    return snapshot(db, section);
  },

  async general(db: Db, ctx: PlatformContext): Promise<SettingsSnapshot<GeneralSettings>> {
    return this.read(db, ctx, "general");
  },

  /**
   * Board P22's values for the auth instance that answers sign-in requests. No operator is behind that request:
   * these values hold no secret and are the same for everyone.
   */
  async securityForAuth(db: Db): Promise<SecuritySettings> {
    return (await snapshot(db, "security")).values;
  },

  /** Saves a section; records which fields changed. Returns the new snapshot. */
  async update<K extends keyof Sections>(
    db: Db,
    ctx: PlatformContext,
    section: K,
    input: Record<string, unknown>,
    now = new Date(),
  ): Promise<SettingsSnapshot<Sections[K]>> {
    assertPlatform(ctx, { settings: ["update"] });
    const next = parsers[section](input);
    const before = (await snapshot(db, section)).values;
    const changed = (Object.keys(next) as (keyof Sections[K])[]).filter((k) => !same(next[k], before[k]));
    const values = { ...next } as Record<string, unknown>;
    await db.transaction(async (tx) => {
      await tx
        .insert(platformSettings)
        .values({ section, values, updatedBy: ctx.userId, updatedAt: now })
        .onConflictDoUpdate({
          target: platformSettings.section,
          set: { values, updatedBy: ctx.userId, updatedAt: now },
        });
      if (changed.length)
        await platformAuditService.record(
          tx,
          { actorId: ctx.userId, action: "settings.update", details: { section, fields: changed.map(String) } },
          now,
        );
    });
    return snapshot(db, section);
  },

  async updateGeneral(
    db: Db,
    ctx: PlatformContext,
    input: Record<string, unknown>,
    now = new Date(),
  ): Promise<SettingsSnapshot<GeneralSettings>> {
    return this.update(db, ctx, "general", input, now);
  },
};
