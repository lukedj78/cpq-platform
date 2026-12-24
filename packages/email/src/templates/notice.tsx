import { Button, Heading, Text } from "@react-email/components";
import { Facts } from "../facts.tsx";
import { EmailLayout } from "../layout.tsx";
import { fill, type Locale, messages, product } from "../messages.ts";

/** The changes a member of the organization hears about: a message block of each name in messages.ts. */
export type NoticeName =
  "reviewRequested" | "modelPublished" | "webhookFailing" | "eveDone" | "welcome" | "supportAccess" | "newSignIn";

export type NoticeEmailProps = {
  name: NoticeName;
  /** Which of the block's sentences the email says, when it has more than one; its `body` otherwise. */
  body?: "bodyRead" | "bodyPack" | "code" | "link" | "passkey" | undefined;
  /** Without the block's last line: it tells the person to do something they can't. */
  withoutNote?: boolean | undefined;
  /** What the block's sentences name: «{by}», «{product}»… */
  values: Record<string, string>;
  facts: [string, string][];
  /** Where the button leads. */
  url: string;
  /** Board C22: where the person turns these emails off. */
  preferencesUrl: string;
  /** Null for someone in no organization: the footer speaks of their account. */
  organization: string | null;
  locale: Locale;
  originalTo?: string | undefined;
};

/** Boards M5, M6, M7, M9, M10, M15 and M16: what happened, its facts, and the page where it is dealt with. */
export function NoticeEmail(props: NoticeEmailProps) {
  const { name, facts, url, preferencesUrl, organization, locale, originalTo } = props;
  const t: Record<string, string> & { title: string; preview: string; cta: string } = messages[locale][name];
  const { member, preferences } = messages[locale].notice;
  const v = { ...props.values, organization: organization ?? "", product };
  const footer = organization === null ? messages[locale].newSignIn.footer : member;
  return (
    <EmailLayout
      preview={fill(t.preview, props.values)}
      lang={locale}
      originalTo={originalTo}
      footer={fill(footer, v)}
      {...(organization === null ? {} : { footerLink: { label: preferences, url: preferencesUrl } })}
    >
      <Heading className="m-0 text-mail-title font-semibold text-ink">{fill(t.title, props.values)}</Heading>
      <Text className="m-0 mt-4 text-mail-body">
        {(t[props.body ?? "body"] ?? "").split(/<b>(.*?)<\/b>/).map((part, i) =>
          i % 2 ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of one fixed sentence, never reordered
            <span key={i} className="font-medium">
              {fill(part, props.values)}
            </span>
          ) : (
            fill(part, props.values)
          ),
        )}
      </Text>
      {facts.length ? <Facts rows={facts} /> : null}
      <Button href={url} className="mt-4 rounded-lg bg-primary px-5 py-3 text-mail-cta font-medium text-white">
        {t.cta}
      </Button>
      {t.note && !props.withoutNote ? <Text className="m-0 mt-4 text-mail-note text-muted">{t.note}</Text> : null}
    </EmailLayout>
  );
}

NoticeEmail.PreviewProps = {
  name: "reviewRequested",
  values: { by: "Luca D.", code: "PB-300", productName: "Pergola bioclimatica PB-300", draft: "14", version: "5" },
  facts: [
    ["Modifiche", "3"],
    ["Test", "42/42"],
    ["Configurazioni da rivedere", "3"],
  ],
  url: "https://app.example.test/it/app/products/p1/versions",
  preferencesUrl: "https://app.example.test/it/app/profile/notifications",
  organization: "Aurora Tende e Pergole",
  locale: "it",
} satisfies NoticeEmailProps;
