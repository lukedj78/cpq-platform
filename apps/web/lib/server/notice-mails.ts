import "server-only";
import { readEnv } from "@cpq-platform/config";
import type { Db } from "@cpq-platform/db";
import {
  fill,
  type Locale,
  messages,
  NoticeEmail,
  type NoticeEmailProps,
  sendEmail,
  senderOf,
} from "@cpq-platform/email";
import {
  type NoticeEvent,
  type NoticeMail,
  noticeMail,
  onNoticeEvent,
  platformSettingsService,
} from "@cpq-platform/services";
import { after } from "next/server";
import { productCode } from "@/lib/product-code";
import { errorFields, log } from "./log";

type Written = Pick<NoticeEmailProps, "name" | "read" | "values" | "facts"> & { subject: string; path: string };

/** The email's words and facts, in the organization's language, and the page its button opens. */
export function writeNotice(n: NoticeMail, locale: Locale): Written {
  const m = messages[locale];
  switch (n.kind) {
    case "review_requested": {
      const t = m.reviewRequested;
      const tests = `${n.tests.passed}/${n.tests.total}`;
      const values = {
        by: n.by,
        code: productCode(n.productKey),
        productName: n.productName,
        draft: String(n.draft),
        version: String(n.version),
        summary: `${t.changes}: ${n.changes} · ${t.tests}: ${tests}`,
      };
      return {
        name: "reviewRequested",
        values,
        subject: fill(t.subject, values),
        facts: [
          [t.changes, String(n.changes)],
          [t.tests, tests],
          ...(n.toReview === null ? [] : ([[t.toReview, String(n.toReview)]] as [string, string][])),
        ],
        path: `/app/products/${n.productId}/versions`,
      };
    }
    case "model_published": {
      const t = m.modelPublished;
      const values = { by: n.approvedBy, code: productCode(n.productKey), version: String(n.version) };
      return {
        name: "modelPublished",
        values,
        subject: fill(t.subject, values),
        facts: [
          [t.version, `v${n.version} · ${n.sha}`],
          [t.approvedBy, n.approvedBy],
        ],
        path: `/app/products/${n.productId}/versions`,
      };
    }
    case "webhook_failing": {
      const t = m.webhookFailing;
      // An organization has no time zone of its own: the platform's customers are in Italy.
      const timeZone = "Europe/Rome";
      const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(d);
      const time = (d: Date) => new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone }).format(d);
      const from = day(n.since);
      const daysAgo = (Date.parse(day(n.lastAt)) - Date.parse(from)) / 86_400_000;
      const since = daysAgo <= 0 ? t.today : daysAgo === 1 ? t.yesterday : t.earlier;
      const values = {
        host: new URL(n.url).host,
        since: fill(since, {
          time: time(n.since),
          day: new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone }).format(n.since),
        }),
        attempts: String(n.attempts),
      };
      const address = `${values.host}${new URL(n.url).pathname}`;
      return {
        name: "webhookFailing",
        values,
        subject: fill(t.subject, values),
        facts: [
          // The whole address where it fits a phone's line; the page it opens has it in full.
          [t.endpoint, address.length > 24 ? values.host : address],
          [t.lastError, `${n.lastError} · ${time(n.lastAt)}`],
          [t.queued, n.queued === 1 ? t.eventsOne : fill(t.eventsMany, { count: String(n.queued) })],
        ],
        path: "/app/settings/webhooks",
      };
    }
    case "eve_done": {
      const t = m.eveDone;
      const { proposals = 0, questions = 0 } = n.result;
      const some = (count: number, one: string, many: string) =>
        count === 1 ? one : fill(many, { count: String(count) });
      const words = {
        proposals: some(proposals, t.proposalsOne, t.proposalsMany),
        questions: some(questions, t.questionsOne, t.questionsMany),
      };
      const values = {
        subject: n.subject,
        code: n.productKey ? productCode(n.productKey) : n.subject,
        prepared: proposals ? fill(questions ? t.preparedBoth : t.preparedProposals, words) : "",
      };
      return {
        name: "eveDone",
        read: n.work === "documents",
        values,
        subject: fill(n.work === "documents" ? t.subjectRead : t.subject, values),
        facts: [
          [t.proposals, String(proposals)],
          [t.questions, String(questions)],
          [t.documents, String(n.result.documents ?? 0)],
        ],
        path: n.productId ? `/app/products/${n.productId}` : "/app/eve",
      };
    }
  }
}

async function send(db: Db, organizationId: string, event: NoticeEvent) {
  const notice = await noticeMail(db, organizationId, event);
  if (!notice) return;
  const env = readEnv();
  const mail = await platformSettingsService.emailForAuth(db);
  const locale: Locale = notice.locale ?? (mail.language === "en" ? "en" : "it");
  const { subject, path, ...written } = writeNotice(notice, locale);
  for (const to of notice.recipients) {
    const sent = await sendEmail(
      env,
      { to: to.email, subject, tag: written.name, from: senderOf(env, mail) },
      (originalTo) =>
        NoticeEmail({
          ...written,
          url: `${env.APP_URL}/${locale}${path}`,
          preferencesUrl: `${env.APP_URL}/${locale}/app/profile/notifications`,
          organization: notice.organizationName,
          locale,
          originalTo,
        }),
    );
    if (!sent.ok) log("warn", "notice email not sent", { organizationId, template: written.name, error: sent.error });
  }
}

/**
 * Boards M5, M6, M7 and M9: when a service has something to tell by email, it goes once the response has gone out and
 * the change is there to be read. The change stands whatever happens to the email.
 */
export function sendNoticesAfterResponse(getDb: () => Db) {
  onNoticeEvent((organizationId, event) => {
    try {
      after(async () => {
        try {
          await send(getDb(), organizationId, event);
        } catch (e) {
          log("error", "notice email failed", { organizationId, kind: event.kind, ...errorFields(e) });
        }
      });
    } catch {
      // Outside a request (a script, a test): nobody is written to.
    }
  });
}
