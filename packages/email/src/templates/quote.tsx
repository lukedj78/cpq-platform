import { Column, Heading, Row, Section, Text } from "@react-email/components";
import { EmailLayout } from "../layout.tsx";
import { fill, type Locale, messages, product } from "../messages.ts";

export type QuoteEmailProps = {
  organization: string;
  /** Who the quote is for, as the quote is titled. */
  customer: string;
  code: string;
  productName: string;
  positions: number;
  /** Already formatted in the recipient's language: the total before VAT, the last day it holds. */
  net: string;
  validUntil: string;
  version: number;
  sha: string;
  /** The seller's own words (G15's Messaggio), in place of the standard opening; its lines kept. */
  message?: string | undefined;
  locale: Locale;
  originalTo?: string | undefined;
};

/**
 * The standard opening, which G15's Messaggio starts from. A quote never given a name of its own is titled as its
 * product: that is nobody to greet by name ("Gentile Finestra").
 */
export function quoteOpening(locale: Locale, values: { customer: string; productName: string }) {
  const t = messages[locale].quote;
  const named = values.customer.trim() !== "" && values.customer.trim() !== values.productName.trim();
  return fill(named ? t.body : t.bodyUnnamed, values);
}

/**
 * Wireframe M3: the quote to the customer, its figures and the PDF attached. The board's «Vedi e accetta» opens the
 * online quote (G19), which comes in R2: until then the customer answers the sender, and sales record the outcome.
 */

export function QuoteEmail(props: QuoteEmailProps) {
  const { organization, customer, code, productName, positions, net, validUntil, version, sha, message } = props;
  const { locale, originalTo } = props;
  const t = messages[locale].quote;
  const v = { organization, customer, code, productName, product, version: String(version), sha };
  const facts: [string, string][] = [
    [t.code, code],
    [t.positions, String(positions)],
    [t.net, net],
    [t.validUntil, validUntil],
  ];
  return (
    <EmailLayout preview={fill(t.preview, v)} lang={locale} originalTo={originalTo} footer={fill(t.footer, v)}>
      <Heading className="m-0 text-mail-title font-semibold text-ink">{t.title}</Heading>
      <Text className="m-0 mt-4 whitespace-pre-line text-mail-body">{message?.trim() || quoteOpening(locale, v)}</Text>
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
      <Text className="m-0 mt-4 text-mail-note text-muted">{fill(t.attached, v)}</Text>
    </EmailLayout>
  );
}

QuoteEmail.PreviewProps = {
  organization: "Aurora Tende e Pergole",
  customer: "Rossi Serramenti",
  code: "PR-2026-0412",
  productName: "Pergola bioclimatica PB-300",
  positions: 1,
  net: "8.420,00 €",
  validUntil: "18 gen 2027",
  version: 4,
  sha: "a91f3c2",
  locale: "it",
} satisfies QuoteEmailProps;
