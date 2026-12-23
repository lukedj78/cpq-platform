import "server-only";
import { readEnv } from "@cpq-platform/config";
import { messages, SiteRequestReceivedEmail, sendEmail, senderOf, toLocale } from "@cpq-platform/email";
import { platformSettingsService, siteRequestService } from "@cpq-platform/services";
import { getDb } from "@/lib/server/db";
import { requestProductLine } from "./request-files";
import { SHARE_PARAM, shareToken } from "./share";

/**
 * F6.8.2 (board M8): the person who asked for a quote on the website gets a confirmation, with the code and a link that
 * opens the configuration again in the widget, sent in the organization's name. The request is already saved: an
 * email that can't leave is logged, never an error for the person.
 */
export async function confirmToCustomer(p: { organizationId: string; requestId: string }): Promise<void> {
  try {
    const db = getDb();
    const n = await siteRequestService.notice(db, { ...p, date: new Date().toISOString().slice(0, 10) });
    const r = n.request;
    const locale = toLocale(r.locale);
    const env = readEnv();
    const mail = await platformSettingsService.emailForAuth(db);
    const url = new URL(`/${locale}/embed/${n.organizationSlug}/${r.productKey}`, env.APP_URL);
    url.searchParams.set(SHARE_PARAM, shareToken(n.selections));
    const sent = await sendEmail(
      env,
      {
        to: r.email,
        subject: messages[locale].siteRequestReceived.subject,
        tag: "site-request-received",
        from: senderOf(env, { senderName: n.organizationName, senderAddress: mail.senderAddress }),
      },
      (originalTo) =>
        SiteRequestReceivedEmail({
          organization: n.organizationName,
          firstName: r.name.trim().split(/\s+/)[0] ?? "",
          productName: r.productName,
          productLine: requestProductLine(n, locale),
          code: r.code,
          url: url.toString(),
          locale,
          originalTo,
        }),
    );
    if (!sent.ok) console.warn(`[email] site-request-received not sent: ${sent.error}`);
  } catch (e) {
    console.warn(`[email] site-request-received failed: ${e instanceof Error ? e.message : String(e)}`);
  }
}
