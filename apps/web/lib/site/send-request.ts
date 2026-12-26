"use server";

import { readEnv } from "@cpq-platform/config";
import { fill, messages, PublicSiteEmail, sendEmail, toLocale } from "@cpq-platform/email";
import { platformSettingsService, requestLimitService } from "@cpq-platform/services";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/server/db";
import { isProgram, senderAddress } from "@/lib/server/person";
import { parseSiteRequest, type SiteRequestField } from "./request";

export type SiteRequestResult =
  | { ok: true }
  | { ok: false; reason: "invalid"; field: SiteRequestField }
  | { ok: false; reason: "too_many" | "unavailable" | "unverified" };

/**
 * Boards A2 and A10: a request from the public site goes by email to the platform's own address (board P21's support
 * email, or else the first platform owner), and the answer goes to who wrote. Nothing is stored, so an email that
 * can't leave is an error the person sees, with what they wrote still in the form.
 */
export async function sendSiteRequestAction(raw: Record<string, unknown>): Promise<SiteRequestResult> {
  // The field no person sees: a program that fills every field is told all is well.
  if (raw.website) return { ok: true };
  if (await isProgram()) return { ok: false, reason: "unverified" };
  const parsed = parseSiteRequest(raw);
  if (!parsed.ok) return { ok: false, reason: "invalid", field: parsed.field };
  // F6.8.15: counted in the database, for the address and for the whole site.
  const turn = await requestLimitService.takePublicForm(getDb(), senderAddress(await headers()));
  if (turn === "all") console.warn("[email] public-site not sent: the site's requests of the hour are used up");
  if (turn !== "ok") return { ok: false, reason: turn === "sender" ? "too_many" : "unavailable" };

  const { request } = parsed;
  const env = readEnv();
  const { values: general } = await platformSettingsService.publicGeneral(getDb());
  const to = general.supportEmail || env.PLATFORM_OWNER_EMAILS?.split(",")[0]?.trim();
  if (!to) {
    console.warn("[email] public-site not sent: no support address in the platform settings");
    return { ok: false, reason: "unavailable" };
  }
  // Read by the platform's people: in the platform's language, whatever the visitor's.
  const locale = toLocale(general.defaultLocale);
  const t = await getTranslations({ locale, namespace: "SiteForm" });
  const mail = messages[locale].publicSite;
  const about = request.kind === "demo" ? mail.demo : mail.contact;
  const facts: [string, string][] = [
    [t("name"), request.name],
    [t("email"), request.email],
    [t("company"), request.company],
    ...(request.kind === "demo"
      ? ([
          [t("sector"), t(`sectors.${request.sector}`)],
          [t("size"), t(`sizes.${request.size}`)],
        ] as [string, string][])
      : ([[t("topic"), t(`topics.${request.topic}`)]] as [string, string][])),
  ];
  try {
    const sent = await sendEmail(
      env,
      {
        to,
        subject: fill(about.subject, { company: request.company }),
        tag: "public-site",
        replyTo: request.email,
      },
      (originalTo) => PublicSiteEmail({ title: about.title, facts, message: request.message, locale, originalTo }),
    );
    if (sent.ok) return { ok: true };
    console.warn(`[email] public-site not sent: ${sent.error}`);
  } catch (e) {
    console.warn(`[email] public-site failed: ${e instanceof Error ? e.message : String(e)}`);
  }
  return { ok: false, reason: "unavailable" };
}
