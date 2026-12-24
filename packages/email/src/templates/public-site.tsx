import { Column, Heading, Row, Section, Text } from "@react-email/components";
import { EmailLayout } from "../layout.tsx";
import { fill, type Locale, messages, product } from "../messages.ts";

export type PublicSiteEmailProps = {
  title: string;
  /** What the person wrote, a name and a value a line. */
  facts: [string, string][];
  message: string;
  locale: Locale;
  originalTo?: string | undefined;
};

/** A demo request or a message from the public site (boards A2, A10), to the platform's own people. */
export function PublicSiteEmail({ title, facts, message, locale, originalTo }: PublicSiteEmailProps) {
  const t = messages[locale].publicSite;
  return (
    <EmailLayout preview={t.preview} lang={locale} originalTo={originalTo} footer={fill(t.footer, { product })}>
      <Heading className="m-0 text-mail-title font-semibold text-ink">{title}</Heading>
      <Section className="mt-4 rounded-lg border border-solid border-border px-4">
        {facts.map(([term, value], i) => (
          <Row
            key={term}
            className={i < facts.length - 1 ? "border-0 border-b border-solid border-border-subtle" : undefined}
          >
            <Column className="py-2.5 text-mail-note text-muted">{term}</Column>
            <Column className="py-2.5 text-right text-mail-note text-ink">{value}</Column>
          </Row>
        ))}
      </Section>
      {message ? <Text className="m-0 mt-4 whitespace-pre-wrap text-mail-body">{message}</Text> : null}
      <Text className="m-0 mt-4 text-mail-note text-muted">{t.reply}</Text>
    </EmailLayout>
  );
}

PublicSiteEmail.PreviewProps = {
  title: "Richiesta di demo",
  facts: [
    ["Nome e cognome", "Marta Ferri"],
    ["Azienda", "Aurora Tende e Pergole"],
  ],
  message: "Vendiamo pergole su misura.",
  locale: "it",
} satisfies PublicSiteEmailProps;
