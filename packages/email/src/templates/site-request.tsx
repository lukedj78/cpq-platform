import { Button, Column, Heading, Row, Section, Text } from "@react-email/components";
import { EmailLayout } from "../layout.tsx";
import { fill, type Locale, messages, product } from "../messages.ts";

export type SiteRequestEmailProps = {
  organization: string;
  /** Who asked, with where when they said it: «Marta Galli · Bergamo». */
  customer: string;
  productName: string;
  /** The product with its measures: «PB-300 · 4.000 × 3.500». */
  productLine: string;
  code: string;
  /** Already formatted; left out when the engine could not price it. */
  estimate?: string | undefined;
  /** The request in the app (G8). */
  url: string;
  locale: Locale;
  originalTo?: string | undefined;
};

/**
 * Board M4: a request from the website, to the organization's sellers, with the configuration attached as PDF and as
 * CSV for their management system (F6.8.13).
 */
export function SiteRequestEmail(props: SiteRequestEmailProps) {
  const { organization, customer, productName, productLine, code, estimate, url, locale, originalTo } = props;
  const t = messages[locale].siteRequest;
  const v = { organization, customer, productName, product };
  const facts: [string, string][] = [
    [t.customer, customer],
    [t.product, productLine],
    [t.code, code],
    ...(estimate ? ([[t.estimate, estimate]] as [string, string][]) : []),
  ];
  return (
    <EmailLayout preview={fill(t.preview, v)} lang={locale} originalTo={originalTo} footer={fill(t.footer, v)}>
      <Heading className="m-0 text-mail-title font-semibold text-ink">{t.title}</Heading>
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
      <Text className="m-0 mt-4 text-mail-note text-muted">{t.attached}</Text>
    </EmailLayout>
  );
}

SiteRequestEmail.PreviewProps = {
  organization: "Aurora Tende e Pergole",
  customer: "Marta Galli · Bergamo",
  productName: "Pergola PB-300",
  productLine: "PB-300 · 4.000 × 3.500",
  code: "CFG-7K2Q-9X",
  estimate: "3.043,60 €",
  url: "https://app.example.test/it/app/requests?id=r1",
  locale: "it",
} satisfies SiteRequestEmailProps;
