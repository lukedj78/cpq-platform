"use server";

import type { EmailSettings } from "@cpq-platform/auth/mail";
import type { SecuritySettings } from "@cpq-platform/auth/security";
import { readEnv } from "@cpq-platform/config";
import { fill, messages, product, sendEmail, senderOf, sendingDomain, TestEmail, toLocale } from "@cpq-platform/email";
import {
  type AiSettings,
  type GeneralSettings,
  type MaintenanceSettings,
  platformPackService,
  platformSettingsService,
  ServiceError,
  type TenantDefaults,
} from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";

export type SaveResult =
  { ok: true; updatedAt: string; updatedByName: string | null } | { ok: false; field: string | null };

async function save(
  section: "ai" | "general" | "security" | "email" | "maintenance" | "tenants",
  values: Record<string, unknown>,
): Promise<SaveResult> {
  const ctx = await getPlatformContext();
  try {
    const packIds =
      section === "tenants"
        ? (await platformPackService.list(getDb(), ctx).catch(() => [])).map((p) => p.id)
        : undefined;
    const saved = await platformSettingsService.update(getDb(), ctx, section, values, new Date(), {
      sendingDomain: sendingDomain(readEnv()),
      packIds,
    });
    revalidatePath("/[locale]/platform/settings", "layout");
    return { ok: true, updatedAt: saved.updatedAt?.toISOString() ?? "", updatedByName: saved.updatedByName };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, field: e.code === "invalid" ? e.message : null };
    throw e;
  }
}

/** Board P21 "Salva": the general section. Returns the wrong field when one is. */
export async function saveGeneralAction(values: GeneralSettings): Promise<SaveResult> {
  return save("general", { ...values });
}

/** Board P22 "Salva": access and security, used by sign-in from the next request. */
export async function saveSecurityAction(values: SecuritySettings): Promise<SaveResult> {
  return save("security", { ...values });
}

/** Board P23 "Salva": who signs the emails, on the sending domain. */
export async function saveEmailAction(values: EmailSettings): Promise<SaveResult> {
  return save("email", { ...values });
}

/** Board P23 "Invia un’email di prova": to the operator who asks, with the saved sender. Resend's error if it fails. */
export async function sendTestEmailAction(locale: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await getPlatformContext();
  const env = readEnv();
  try {
    const [me, mail] = await Promise.all([
      platformSettingsService.testEmailRecipient(getDb(), ctx),
      platformSettingsService.emailForAuth(getDb()),
    ]);
    const lang = mail.language === "recipient" ? toLocale(locale) : mail.language;
    const result = await sendEmail(
      env,
      {
        to: me.email,
        subject: fill(messages[lang].test.subject, { product }),
        tag: "test",
        from: senderOf(env, mail),
        replyTo: mail.replyTo || undefined,
      },
      (originalTo) => TestEmail({ operator: me.name, locale: lang, originalTo }),
    );
    return result.ok ? { ok: true } : { ok: false, error: result.error };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, error: e.code };
    return { ok: false, error: e instanceof Error ? e.message : "unknown error" };
  }
}

/** Board P26 "Salva": maintenance, the notice and the window, read by the app from the next request. */
export async function saveMaintenanceAction(values: MaintenanceSettings): Promise<SaveResult> {
  return save("maintenance", { ...values });
}

/** Board P25 "Salva": what a tenant starts with, from the next one created. */
export async function saveTenantsAction(values: TenantDefaults): Promise<SaveResult> {
  return save("tenants", { ...values });
}

/** Board P24 "Salva": eve's version, the tenants' own keys and the budget, from eve's next model call. */
export async function saveAiAction(values: AiSettings): Promise<SaveResult> {
  return save("ai", { ...values });
}
