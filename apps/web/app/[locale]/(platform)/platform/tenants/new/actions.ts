"use server";

import { securityDefaults } from "@cpq-platform/auth/security";
import { readEnv } from "@cpq-platform/config";
import { fill, InvitationEmail, messages, sendEmail, senderOf, toLocale } from "@cpq-platform/email";
import {
  type NewTenant,
  platformPackService,
  platformSettingsService,
  ServiceError,
  tenantService,
} from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/server/db";
import { requirePlatformContext } from "@/lib/server/platform";

export type CreateTenantResult =
  { ok: true; id: string; emailSent: boolean } | { ok: false; code: ServiceError["code"]; field?: string };

/**
 * Board P3 «Crea e invita l'owner»: the organization, its profile and the owner's invitation, then the invitation
 * email as the auth layer sends a tenant's own. The tenant exists even when the email fails: the console says so
 * and the invitation can be sent again from the tenant.
 */
export async function createTenantAction(input: NewTenant, locale: string): Promise<CreateTenantResult> {
  const ctx = await requirePlatformContext();
  const db = getDb();
  try {
    const [security, packs, mail, defaults] = await Promise.all([
      platformSettingsService.securityForAuth(db).catch(() => securityDefaults),
      platformPackService.list(db, ctx).catch(() => []),
      platformSettingsService.emailForAuth(db),
      platformSettingsService.tenantDefaults(db),
    ]);
    const made = await tenantService.create(db, ctx, input, {
      inviteDays: security.inviteDays,
      packIds: packs.map((p) => p.id),
      // Board P25: the trial's length and the functions the tenant starts with.
      trialDays: defaults.trialDays,
      capabilities: defaults.capabilities,
    });
    const env = readEnv();
    const lang = mail.language === "recipient" ? toLocale(locale) : mail.language;
    const t = messages[lang].invitation;
    const values = {
      inviter: ctx.name || ctx.email,
      organization: input.name.trim(),
      role: "owner",
      email: input.ownerEmail.trim().toLowerCase(),
    };
    const url = `${env.APP_URL}/${lang}/invite/${made.invitationId}`;
    const sent = await sendEmail(
      env,
      {
        to: values.email,
        subject: fill(t.subject, values),
        tag: "invitation",
        from: senderOf(env, mail),
        replyTo: mail.replyTo || undefined,
      },
      (originalTo) => InvitationEmail({ ...values, url, days: security.inviteDays, locale: lang, originalTo }),
    );
    if (!sent.ok && !env.VERCEL_ENV) console.info(`[console] invitation link (email not sent): ${url}`);
    revalidatePath("/[locale]/platform/tenants", "layout");
    return { ok: true, id: made.organizationId, emailSent: sent.ok };
  } catch (e) {
    if (e instanceof ServiceError)
      return { ok: false, code: e.code, field: (e.details as { field?: string } | undefined)?.field };
    throw e;
  }
}
