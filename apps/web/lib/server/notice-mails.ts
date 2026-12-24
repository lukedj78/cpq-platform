import "server-only";
import type { AuthNews, NewSignIn } from "@cpq-platform/auth";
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
  toward,
} from "@cpq-platform/email";
import {
  type NoticeEvent,
  type NoticeMail,
  noticeMail,
  onNoticeEvent,
  platformSettingsService,
  tellByEmail,
} from "@cpq-platform/services";
import { after } from "next/server";
import { productCode } from "@/lib/product-code";
import { device, deviceName } from "@/lib/user-agent";
import { errorFields, log } from "./log";

type Written = Pick<NoticeEmailProps, "name" | "body" | "withoutNote" | "values" | "facts"> & {
  subject: string;
  path: string;
};

// An organization has no time zone of its own: the platform's customers are in Italy.
const timeZone = "Europe/Rome";
const dayOf = (d: Date, locale: Locale) =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone }).format(d);
const timeOf = (d: Date, locale: Locale) => new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone }).format(d);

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
      const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(d);
      const time = (d: Date) => timeOf(d, locale);
      const from = day(n.since);
      const daysAgo = (Date.parse(day(n.lastAt)) - Date.parse(from)) / 86_400_000;
      const since = daysAgo <= 0 ? t.today : daysAgo === 1 ? t.yesterday : t.earlier;
      const values = {
        host: new URL(n.url).host,
        since: fill(since, {
          time: time(n.since),
          day: dayOf(n.since, locale),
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
        body: n.work === "documents" ? "bodyRead" : undefined,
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
    case "support_access": {
      const t = m.supportAccess;
      const values = {
        organization: n.organizationName,
        toward: toward(locale, n.organizationName),
        reason: n.reason,
        duration: fill(t.minutes, { count: String(n.minutes) }),
        permissions: n.readOnly ? t.readOnly : t.full,
      };
      return {
        name: "supportAccess",
        values,
        subject: t.subject,
        facts: [
          [t.reason, values.reason],
          [t.duration, values.duration],
          [t.permissions, values.permissions],
          [t.start, `${dayOf(n.at, locale)} · ${timeOf(n.at, locale)}`],
        ],
        path: "/app/settings/audit",
      };
    }
    case "owner_joined": {
      const values = { organization: n.organizationName, pack: n.pack ?? "" };
      return {
        name: "welcome",
        body: n.pack ? "bodyPack" : undefined,
        values,
        subject: fill(m.welcome.subject, values),
        facts: [],
        path: "/app",
      };
    }
  }
}

/** Board M16, in the language the person signed in with. */
export function writeSignIn(s: Omit<NewSignIn, "email" | "organization">): Written {
  const { locale } = s;
  const t = messages[locale].newSignIn;
  const seen = device(s.userAgent);
  const name = seen.browser === "Browser" && !seen.system ? t.unknown : deviceName(seen);
  const place = [s.place.city, s.place.country].filter(Boolean).join(", ");
  return {
    name: "newSignIn",
    body: s.how,
    values: { device: name, place: s.place.city ? `, ${s.place.city}` : "" },
    subject: t.subject,
    facts: [
      [t.device, name],
      ...(place ? ([[t.place, fill(t.about, { place })]] as [string, string][]) : []),
      [t.when, `${dayOf(s.at, locale)} · ${timeOf(s.at, locale)}`],
    ],
    path: "/app/profile",
  };
}

type Mail = Awaited<ReturnType<typeof platformSettingsService.emailForAuth>>;

async function deliver(to: string, w: Written, locale: Locale, organization: string | null, mail: Mail) {
  const env = readEnv();
  const { subject, path, ...written } = w;
  const sent = await sendEmail(
    env,
    { to, subject, tag: written.name, from: senderOf(env, mail), replyTo: mail.replyTo || undefined },
    (originalTo) =>
      NoticeEmail({
        ...written,
        // Only an email someone reads the answers of asks for one.
        withoutNote: written.name === "supportAccess" && !mail.replyTo,
        url: `${env.APP_URL}/${locale}${path}`,
        preferencesUrl: `${env.APP_URL}/${locale}/app/profile/notifications`,
        organization,
        locale,
        originalTo,
      }),
  );
  if (!sent.ok) log("warn", "notice email not sent", { template: written.name, error: sent.error });
}

async function send(db: Db, organizationId: string, event: NoticeEvent) {
  const notice = await noticeMail(db, organizationId, event);
  if (!notice) return;
  const mail = await platformSettingsService.emailForAuth(db);
  const locale: Locale = notice.locale ?? (mail.language === "en" ? "en" : "it");
  const written = writeNotice(notice, locale);
  for (const to of notice.recipients) await deliver(to.email, written, locale, notice.organizationName, mail);
}

function afterResponse(kind: string, work: () => Promise<void>, about: Record<string, string> = {}) {
  try {
    after(async () => {
      try {
        await work();
      } catch (e) {
        log("error", "notice email failed", { kind, ...about, ...errorFields(e) });
      }
    });
  } catch {
    // Outside a request (a script, a test): nobody is written to.
  }
}

/** What auth tells: a sign-in from a browser the person never used (M16), and who came to own a tenant (M10). */
export const authNews = (getDb: () => Db): AuthNews => ({
  ownerJoined: (organizationId, userId) => tellByEmail(organizationId, { kind: "owner_joined", userId }),
  newSignIn: (signIn) =>
    afterResponse("new_sign_in", async () => {
      const mail = await platformSettingsService.emailForAuth(getDb());
      await deliver(signIn.email, writeSignIn(signIn), signIn.locale, signIn.organization, mail);
    }),
});

/**
 * Boards M5, M6, M7, M9, M10 and M15: when a service has something to tell by email, it goes once the response has
 * gone out and the change is there to be read. The change stands whatever happens to the email.
 */
export function sendNoticesAfterResponse(getDb: () => Db) {
  onNoticeEvent((organizationId, event) =>
    afterResponse(event.kind, () => send(getDb(), organizationId, event), { organizationId }),
  );
}
