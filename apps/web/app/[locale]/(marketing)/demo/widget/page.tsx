import { Card } from "@cpq-platform/ui/components/card";
import { CodeBlock, CodeBlockContent } from "@cpq-platform/ui/components/code-block";
import { SiteEyebrow, SiteHeading, SiteLead, SiteSection } from "@cpq-platform/ui/components/site-section";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LiveWidget } from "@/components/site/live-widget";
import { siteMetadata } from "@/components/site/page-metadata";
import { SiteButton } from "@/components/site/site-button";

export const generateMetadata = ({ params }: PageProps<"/[locale]/demo/widget">) => siteMetadata(params, "WidgetDemo");

/** Board A8: the widget as a customer's site shows it, live, beside the line of code that puts it there. */
export default async function WidgetDemoPage({ params }: PageProps<"/[locale]/demo/widget">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("WidgetDemo");
  const snippet = `<script src="…/widget.js" data-org="valbrina"\n  data-product="finestra" data-lang="${locale}" async></script>`;
  return (
    <SiteSection>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_520px] lg:gap-16">
        <div className="flex flex-col gap-3.5">
          <SiteHeading level={1} eyebrow={t("eyebrow")}>
            {t("title")}
          </SiteHeading>
          <SiteLead>{t("lead")}</SiteLead>
          <Card padding="item" gap="sm">
            <SiteEyebrow level={2}>{t("code")}</SiteEyebrow>
            <CodeBlock frame="none" size="note">
              <CodeBlockContent wrap>{snippet}</CodeBlockContent>
            </CodeBlock>
          </Card>
          <p className="text-label leading-normal text-ink-quiet">{t("invented")}</p>
          <SiteButton href="/demo">{t("cta")}</SiteButton>
        </div>
        <LiveWidget lang={locale} title={t("frame")} />
      </div>
    </SiteSection>
  );
}
