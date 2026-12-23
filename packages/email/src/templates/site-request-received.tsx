import { Button, Column, Heading, Row, Section, Text } from "@react-email/components";
import { EmailLayout } from "../layout.tsx";
import { fill, type Locale, messages, product } from "../messages.ts";

export type SiteRequestReceivedEmailProps = {
  organization: string;
  /** The person's first name, for the greeting. */
  firstName: string;
  productName: string;
  /** The product with its measures: «PB-300 · 4.000 × 3.500». */
  productLine: string;
  code: string;
  /** The configuration again: the page the widget was on, with the code (F6.8.6). */
  url: string;
  locale: Locale;
  originalTo?: string | undefined;
};

/**
 * Board M8: the person who asked for a quote on the website hears that the organization has it, with the code to
 * open the configuration again (F6.8.2).
 */
export function SiteRequestReceivedEmail(props: SiteRequestReceivedEmailProps) {
  const { organization, firstName, productName, productLine, code, url, locale, originalTo } = props;
  const t = messages[locale].siteRequestReceived;
  const v = { organization, firstName, productName, product };
  const facts: [string, string][] = [
    [t.code, code],
    [t.product, productLine],
  ];
  return (
    <EmailLayout preview={fill(t.preview, v)} lang={locale} originalTo={originalTo} footer={fill(t.footer, v)}>
      <Heading className="m-0 text-mail-title font-semibold text-ink">
        {firstName ? fill(t.title, v) : t.titleNoName}
      </Heading>
      <Text className="m-0 mt-4 text-mail-body">{fill(t.body, v)}</Text>
      <Section className="mt-4 rounded-lg border border-solid border-border px-4">
        {facts.map(([term, value], i) => (
          <Row
            key={term}
            className={i < facts.length - 1 ? "border-0 border-b border-solid border-border-subtle" : undefined}
          >
            <Column className="py-2.5 text-mail-note text-muted">{term}</Column>
            <Column className="py-2.5 text-right font-mono text-mail-note text-ink">{value}</Column>
          </Row>
        ))}
      </Section>
      <Button href={url} className="mt-4 rounded-lg bg-primary px-5 py-3 text-mail-cta font-medium text-white">
        {t.cta}
      </Button>
      <Text className="m-0 mt-4 text-mail-note text-muted">{t.note}</Text>
    </EmailLayout>
  );
}

SiteRequestReceivedEmail.PreviewProps = {
  organization: "Aurora Tende e Pergole",
  firstName: "Marta",
  productName: "Pergola bioclimatica",
  productLine: "PB-300 · 4.000 × 3.500",
  code: "CFG-7K2Q-9X",
  url: "https://auroratende.it/pergole?cpq=CFG-7K2Q-9X",
  locale: "it",
} satisfies SiteRequestReceivedEmailProps;
