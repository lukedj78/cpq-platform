/**
 * The platform's settings (boards P21-P26): one section a page of the console's Impostazioni. Reading takes
 * settings:read, saving settings:update; every save lands in the platform's register with the fields it changed.
 * A section not saved yet reads as its defaults.
 */

import { type EmailSettings, emailDefaults, emailLanguages } from "@cpq-platform/auth/mail";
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
import { type Db, schema, type TenantPlan } from "@cpq-platform/db";
import { eq } from "drizzle-orm";
import { type Capability, capabilityRegistry } from "./capabilities.ts";
import { ServiceError } from "./context.ts";
import { type EveVersionKey, eveVersions } from "./eve-versions.ts";
import { assertPlatform, type PlatformContext } from "./platform.ts";
import { platformAuditService } from "./platform-audit.ts";
import { TRIAL_DAYS, tenantPlans } from "./tenants.ts";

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

/** Board P25: what a tenant starts with when it is created. A trial of 0 days means no trial. */
export const trialDayChoices = [0, 14, 30, 60] as const;
/** Where a tenant's data lives (ADR 0006): one region today. */
export const dataRegions = ["eu-central"] as const;
export interface TenantDefaults {
  plan: TenantPlan;
  trialDays: (typeof trialDayChoices)[number];
  region: (typeof dataRegions)[number];
  /** The industry pack proposed at creation; null: chosen when the tenant is made. */
  packId: string | null;
  /** On or off for a new tenant; the existing ones keep theirs (changed from their own page). */
  capabilities: Record<Capability, boolean>;
}
export const tenantDefaults: TenantDefaults = {
  plan: "starter",
  trialDays: TRIAL_DAYS as TenantDefaults["trialDays"],
  region: "eu-central",
  packId: null,
  capabilities: Object.fromEntries(capabilityRegistry.map((c) => [c.key, c.default])) as Record<Capability, boolean>,
};

/** Board P25's section, checked field by field; the first wrong one is the error. */
export function parseTenants(input: Record<string, unknown>, opts: ParseOptions = {}): TenantDefaults {
  const plan = input.plan;
  if (typeof plan !== "string" || !tenantPlans.includes(plan as TenantPlan)) throw new ServiceError("invalid", "plan");
  const trialDays = input.trialDays;
  if (!trialDayChoices.includes(trialDays as never)) throw new ServiceError("invalid", "trialDays");
  if (!dataRegions.includes(input.region as never)) throw new ServiceError("invalid", "region");
  const packId = input.packId === null || input.packId === "" ? null : input.packId;
  if (packId !== null && (typeof packId !== "string" || (opts.packIds && !opts.packIds.includes(packId))))
    throw new ServiceError("invalid", "packId");
  const given = (input.capabilities ?? {}) as Record<string, unknown>;
  const capabilities = { ...tenantDefaults.capabilities };
  for (const c of capabilityRegistry) {
    const v = given[c.key];
    if (v !== undefined && typeof v !== "boolean") throw new ServiceError("invalid", "capabilities");
    if (typeof v === "boolean") capabilities[c.key] = v;
  }
  return {
    plan: plan as TenantPlan,
    trialDays: trialDays as TenantDefaults["trialDays"],
    region: input.region as TenantDefaults["region"],
    packId: packId as string | null,
    capabilities,
  };
}

/** What a section's check needs from the deployment. */
export interface ParseOptions {
  /** The industry packs a new tenant may be proposed (P25); unchecked when left out. */
  packIds?: string[];
  /** EMAIL_FROM's domain: the only one Resend sends from (board P23). */
  sendingDomain?: string;
}

/** Board P23's section: the sender on the sending domain, a reply-to address, the language. */
export function parseEmail(input: Record<string, unknown>, opts: ParseOptions = {}): EmailSettings {
  const str = (k: string) => (typeof input[k] === "string" ? (input[k] as string).trim() : "");
  const senderName = str("senderName").replace(/[<>"]/g, "");
  if (senderName.length > 60) throw new ServiceError("invalid", "senderName");
  const senderAddress = str("senderAddress").toLowerCase();
  if (senderAddress) {
    if (!email.test(senderAddress)) throw new ServiceError("invalid", "senderAddress");
    if (opts.sendingDomain && senderAddress.split("@").pop() !== opts.sendingDomain)
      throw new ServiceError("invalid", "senderAddress");
  }
  const replyTo = str("replyTo");
  if (replyTo && !email.test(replyTo)) throw new ServiceError("invalid", "replyTo");
  const language = str("language");
  if (!(emailLanguages as readonly string[]).includes(language)) throw new ServiceError("invalid", "language");
  return { senderName, senderAddress, replyTo, language: language as EmailSettings["language"] };
}

/** Board P26: how long a scheduled maintenance window lasts. */
export const maintenanceMinuteChoices = [30, 60, 120, 240] as const;

/** Board P26. Times are ISO instants (UTC); the page shows and reads them in the platform's time zone (P21). */
export interface MaintenanceSettings {
  /** On now, until switched off: tenants see the maintenance page (Z5), operators still get in. */
  maintenance: boolean;
  /** When maintenance switched on by hand should end, for board Z5's "Torniamo alle…" (empty: not said). */
  expectedEnd: string;
  /** A banner for every tenant between `noticeFrom` and `noticeTo` (empty: no banner). */
  notice: string;
  noticeFrom: string;
  noticeTo: string;
  /** A window that switches maintenance on by itself (empty: none). */
  windowStart: string;
  windowMinutes: (typeof maintenanceMinuteChoices)[number];
}

export const maintenanceDefaults: MaintenanceSettings = {
  maintenance: false,
  expectedEnd: "",
  notice: "",
  noticeFrom: "",
  noticeTo: "",
  windowStart: "",
  windowMinutes: 60,
};

const instant = (v: unknown, field: string): string => {
  if (v === "" || v === null || v === undefined) return "";
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) throw new ServiceError("invalid", field);
  return d.toISOString();
};

export function parseMaintenance(input: Record<string, unknown>): MaintenanceSettings {
  const notice = typeof input.notice === "string" ? input.notice.trim() : "";
  if (notice.length > 200) throw new ServiceError("invalid", "notice");
  const noticeFrom = instant(input.noticeFrom, "noticeFrom");
  const noticeTo = instant(input.noticeTo, "noticeTo");
  if (notice && (!noticeFrom || !noticeTo)) throw new ServiceError("invalid", "noticeTo");
  if (noticeFrom && noticeTo && noticeTo <= noticeFrom) throw new ServiceError("invalid", "noticeTo");
  const minutes = maintenanceMinuteChoices.find((m) => String(m) === String(input.windowMinutes));
  if (minutes === undefined) throw new ServiceError("invalid", "windowMinutes");
  return {
    maintenance: input.maintenance === true || input.maintenance === "on",
    expectedEnd: instant(input.expectedEnd, "expectedEnd"),
    notice,
    noticeFrom: notice ? noticeFrom : "",
    noticeTo: notice ? noticeTo : "",
    windowStart: instant(input.windowStart, "windowStart"),
    windowMinutes: minutes,
  };
}

/** What the app shows now (board P26): the maintenance page and until when, and the banner's message. */
export interface MaintenanceNow {
  active: boolean;
  /** When a scheduled window ends; null when switched on by hand. */
  until: Date | null;
  notice: string | null;
}

export function maintenanceAt(settings: MaintenanceSettings, now: Date): MaintenanceNow {
  const start = settings.windowStart ? new Date(settings.windowStart) : null;
  const end = start ? new Date(start.getTime() + settings.windowMinutes * 60_000) : null;
  const inWindow = Boolean(start && end && now >= start && now < end);
  const showNotice =
    Boolean(settings.notice) && now >= new Date(settings.noticeFrom) && now < new Date(settings.noticeTo);
  return {
    active: settings.maintenance || inWindow,
    until: settings.maintenance
      ? settings.expectedEnd && new Date(settings.expectedEnd) > now
        ? new Date(settings.expectedEnd)
        : null
      : inWindow
        ? end
        : null,
    notice: showNotice ? settings.notice : null,
  };
}

/** Board P24: what eve may spend for each tenant in a month, in US dollars as the model's provider bills; 0: no limit. */
export const eveBudgetChoices = [0, 50, 100, 200, 500] as const;
/** At the budget: eve stops and the app goes on, or eve goes on and the spend shows in its activity (F9). */
export const atBudgetChoices = ["stop", "continue"] as const;

export interface AiSettings {
  version: EveVersionKey;
  /** Tenants may bring their own provider key (C14); off, eve uses only the platform's model. */
  ownKeys: boolean;
  monthlyBudget: (typeof eveBudgetChoices)[number];
  atBudget: (typeof atBudgetChoices)[number];
}

export const aiDefaults: AiSettings = {
  version: eveVersions[0].key,
  ownKeys: true,
  monthlyBudget: 100,
  atBudget: "stop",
};

/** Board P24's section, checked field by field; the first wrong one is the error. */
export function parseAi(input: Record<string, unknown>): AiSettings {
  const version = eveVersions.find((v) => v.key === input.version)?.key;
  if (!version) throw new ServiceError("invalid", "version");
  if (typeof input.ownKeys !== "boolean") throw new ServiceError("invalid", "ownKeys");
  const monthlyBudget = eveBudgetChoices.find((n) => n === input.monthlyBudget);
  if (monthlyBudget === undefined) throw new ServiceError("invalid", "monthlyBudget");
  const atBudget = atBudgetChoices.find((c) => c === input.atBudget);
  if (!atBudget) throw new ServiceError("invalid", "atBudget");
  return { version, ownKeys: input.ownKeys, monthlyBudget, atBudget };
}

type Sections = {
  ai: AiSettings;
  general: GeneralSettings;
  security: SecuritySettings;
  email: EmailSettings;
  maintenance: MaintenanceSettings;
  tenants: TenantDefaults;
};
const defaults: { [K in keyof Sections]: Sections[K] } = {
  ai: aiDefaults,
  general: generalDefaults,
  security: securityDefaults,
  email: emailDefaults,
  maintenance: maintenanceDefaults,
  tenants: tenantDefaults,
};
const parsers: { [K in keyof Sections]: (input: Record<string, unknown>, opts: ParseOptions) => Sections[K] } = {
  ai: parseAi,
  general: parseGeneral,
  security: parseSecurity,
  email: parseEmail,
  maintenance: parseMaintenance,
  tenants: parseTenants,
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

  /** Board P21's values where no operator is behind the request (the maintenance page, Z5): nothing secret. */
  async publicGeneral(db: Db): Promise<SettingsSnapshot<GeneralSettings>> {
    return snapshot(db, "general");
  },

  /** Board P26 for the app's frame: no operator behind the request, nothing secret in it. */
  async maintenanceNow(db: Db, now = new Date()): Promise<MaintenanceNow> {
    return maintenanceAt((await snapshot(db, "maintenance")).values, now);
  },

  /** Board P25's values for creating a tenant, from the console or by sign-up: nothing secret in them. */
  async tenantDefaults(db: Db): Promise<TenantDefaults> {
    const values = (await snapshot(db, "tenants")).values;
    return { ...values, capabilities: { ...tenantDefaults.capabilities, ...values.capabilities } };
  },

  /** Board P24's values where eve runs, with no operator behind the request: nothing secret in them. */
  async aiForApp(db: Db): Promise<AiSettings> {
    return (await snapshot(db, "ai")).values;
  },

  /** Board P23's values for the emails auth sends: the same for everyone, no secret in them. */
  async emailForAuth(db: Db): Promise<EmailSettings> {
    return (await snapshot(db, "email")).values;
  },

  /** Board P23's test email goes to the operator who asks for it; only who may change settings may ask. */
  async testEmailRecipient(db: Db, ctx: PlatformContext): Promise<{ email: string; name: string }> {
    assertPlatform(ctx, { settings: ["update"] });
    const [me] = await db.select({ email: user.email, name: user.name }).from(user).where(eq(user.id, ctx.userId));
    if (!me) throw new ServiceError("not_found", `no user ${ctx.userId}`);
    return { email: me.email, name: me.name || me.email };
  },

  /** Saves a section; records which fields changed. Returns the new snapshot. */
  async update<K extends keyof Sections>(
    db: Db,
    ctx: PlatformContext,
    section: K,
    input: Record<string, unknown>,
    now = new Date(),
    opts: ParseOptions = {},
  ): Promise<SettingsSnapshot<Sections[K]>> {
    assertPlatform(ctx, { settings: ["update"] });
    const next = parsers[section](input, opts);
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
