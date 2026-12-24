import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Icon } from "@cpq-platform/ui/components/icon";
import { SiteHeading, SiteSection } from "@cpq-platform/ui/components/site-section";
import type { Metadata } from "next";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { type LegalDoc, LegalIndex, LegalJump, LegalTabs } from "./legal-nav";

type Params = Promise<{ locale: string }>;

/** A draft is not for search engines: `robots` goes when the documents are in force. */
export async function legalMetadata(params: Params, doc: LegalDoc): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Legal" });
  return { title: t(`${doc}.title`), robots: { index: false } };
}

/**
 * Board A3, for the privacy notice, the terms and the cookie notice. The words live in the messages (`Legal`), one
 * paragraph a line; `<todo>` marks what the company has still to say, so nobody mistakes it for a fact.
 */
export async function LegalPage({ params, doc }: { params: Params; doc: LegalDoc }) {
  setRequestLocale((await params).locale);
  const t = await getTranslations("Legal");
  const messages = await getMessages();
  const keys = Object.keys(messages.Legal[doc].sections);
  // The keys come from the messages themselves, so each one is there; the types know each document's own only.
  const say = (key: string) => key as Parameters<typeof t>[0];
  const sections = keys.map((key) => ({ id: key, title: t(say(`${doc}.sections.${key}.title`)) }));
  return (
    <SiteSection>
      <div className="flex gap-16">
        <LegalIndex sections={sections} />
        <article className="flex min-w-0 max-w-190 flex-1 flex-col gap-7">
          <div className="flex flex-col gap-2.5">
            <LegalTabs doc={doc} />
            <SiteHeading level={1}>{t(`${doc}.title`)}</SiteHeading>
            <p className="text-label leading-normal text-muted-foreground">{t("status")}</p>
          </div>
          <Alert variant="warning" appearance="soft-tone">
            <Icon name="triangle-alert" />
            <AlertTitle>{t("draftTitle")}</AlertTitle>
            <AlertDescription>{t("draftText")}</AlertDescription>
          </Alert>
          <LegalJump sections={sections} />
          {sections.map(({ id, title }, i) => (
            <section key={id} id={id} className="flex scroll-mt-8 flex-col gap-2.5">
              <h2 className="text-subheading leading-normal font-medium md:text-step">
                {i + 1}. {title}
              </h2>
              {t
                .raw(say(`${doc}.sections.${id}.text`))
                .split("\n")
                .map((paragraph: string) => (
                  <p key={paragraph} className="text-lead leading-prose text-ink-quiet">
                    {withPlaceholders(paragraph)}
                  </p>
                ))}
            </section>
          ))}
        </article>
      </div>
    </SiteSection>
  );
}

/** A paragraph with its `<todo>[…]</todo>` parts as amber tags. */
function withPlaceholders(paragraph: string) {
  return paragraph.split(/<todo>(.*?)<\/todo>/).map((part, i) =>
    i % 2 === 1 ? (
      <Badge key={part} variant="warning" size="inline">
        {part}
      </Badge>
    ) : (
      part
    ),
  );
}
