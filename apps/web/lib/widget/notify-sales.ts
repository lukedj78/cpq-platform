import "server-only";
import { readEnv } from "@cpq-platform/config";
import { fill, messages, SiteRequestEmail, sendEmail, senderOf, toLocale } from "@cpq-platform/email";
import { platformSettingsService, siteRequestService } from "@cpq-platform/services";
import { getTranslations } from "next-intl/server";
import { renderRequestPdf } from "@/lib/quote/site-request-pdf";
import { getDb } from "@/lib/server/db";
import { requestChoices, requestCsv, requestEstimate, requestProductLine } from "./request-files";

/**
 * F6.8.13 (board M4): a request from the website goes by email to the organization's sellers, with the configuration
 * as PDF and as CSV for their management system. One email each; outside production they go to the dev inbox. The
 * request is already saved: an email that can't leave is logged, never an error for the person on the website.
 */
export async function notifySales(p: { organizationId: string; requestId: string }): Promise<void> {
  try {
    const db = getDb();
    const n = await siteRequestService.notice(db, { ...p, date: new Date().toISOString().slice(0, 10) });
    if (!n.recipients.length) return;
    // The language the website spoke: the organization's own, most likely.
    const locale = toLocale(n.request.locale);
    const t = await getTranslations({ locale, namespace: "SiteRequestFiles" });
    const choices = requestChoices(n, locale, { yes: t("yes"), no: t("no") });
    const productLine = requestProductLine(n, locale);
    const estimate = requestEstimate(n, locale);
    const r = n.request;
    const pdf = await renderRequestPdf(
      {
        organization: n.organizationName,
        code: r.code,
        receivedAt: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(r.createdAt),
        productLine,
        version: `v${r.versionNumber} · ${r.versionSha.slice(0, 7)}`,
        contact: { name: r.name, email: r.email, phone: r.phone, postcode: r.postcode, message: r.message },
        choices,
        estimate,
        createdAt: r.createdAt,
      },
      {
        title: t("title"),
        received: t("received"),
        configuration: t("configuration"),
        version: t("version"),
        customer: t("customer"),
        name: t("name"),
        email: t("email"),
        phone: t("phone"),
        postcode: t("postcode"),
        message: t("message"),
        choices: t("choices"),
        estimate: t("estimate"),
        footer: t("footer"),
      },
    );
    const csv = Buffer.from(requestCsv(n, choices), "utf8");
    const env = readEnv();
    const mail = await platformSettingsService.emailForAuth(db);
    const customer = [r.name, r.postcode].filter(Boolean).join(" · ");
    const values = { productName: r.productName };
    for (const to of n.recipients) {
      const sent = await sendEmail(
        env,
        {
          to: to.email,
          subject: fill(messages[locale].siteRequest.subject, values),
          tag: "site-request",
          from: senderOf(env, { senderName: n.organizationName, senderAddress: mail.senderAddress }),
          // The seller answers the person who asked.
          replyTo: r.email,
          attachments: [
            { filename: `${r.code}.pdf`, content: pdf },
            { filename: `${r.code}.csv`, content: csv },
          ],
        },
        (originalTo) =>
          SiteRequestEmail({
            organization: n.organizationName,
            customer,
            productName: r.productName,
            productLine,
            code: r.code,
            estimate,
            url: `${env.APP_URL}/${locale}/app/requests?id=${r.id}`,
            locale,
            originalTo,
          }),
      );
      if (!sent.ok) console.warn(`[email] site-request not sent: ${sent.error}`);
    }
  } catch (e) {
    console.warn(`[email] site-request failed: ${e instanceof Error ? e.message : String(e)}`);
  }
}
