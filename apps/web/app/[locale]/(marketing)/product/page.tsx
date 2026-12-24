import { Badge } from "@cpq-platform/ui/components/badge";
import { Icon } from "@cpq-platform/ui/components/icon";
import { SiteHeading, SiteLead, SiteSection } from "@cpq-platform/ui/components/site-section";
import { cn } from "@cpq-platform/ui/lib/cn";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { siteMetadata } from "@/components/site/page-metadata";
import { Sample } from "@/components/site/samples";
import { SiteCta } from "@/components/site/site-cta";

const parts = [
  { key: "engine", icon: "cpu", sample: "configurator" },
  { key: "eve", icon: "sparkles", sample: "eve" },
  { key: "editor", icon: "workflow", sample: "editor" },
  { key: "widget", icon: "globe", sample: "widget" },
  { key: "api", icon: "key", sample: "api" },
] as const;

export const generateMetadata = ({ params }: PageProps<"/[locale]/product">) => siteMetadata(params, "Product");

/** Board A6: the five parts of the product, each with a piece of it. The footer links to every one (`#engine`…). */
export default async function ProductPage({ params }: PageProps<"/[locale]/product">) {
  setRequestLocale((await params).locale);
  const t = await getTranslations("Product");
  return (
    <>
      <SiteSection size="tight">
        <SiteHeading size="page">{t("title")}</SiteHeading>
        <SiteLead>{t("lead")}</SiteLead>
      </SiteSection>
      {parts.map(({ key, icon, sample }, i) => (
        <SiteSection key={key} id={key} tone={i % 2 ? "subtle" : "default"}>
          <div className="grid items-center gap-5 md:grid-cols-2 md:gap-14">
            <div className={cn("flex flex-col gap-3.5", i % 2 && "md:order-last")}>
              <Badge variant="neutral" className="self-start">
                <Icon name={icon} />
                {t(`parts.${key}.chip`)}
              </Badge>
              <SiteHeading>{t(`parts.${key}.title`)}</SiteHeading>
              <SiteLead>{t(`parts.${key}.text`)}</SiteLead>
            </div>
            <Sample kind={sample} height="part" />
          </div>
        </SiteSection>
      ))}
      <SiteCta />
    </>
  );
}
