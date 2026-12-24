import { Icon } from "@cpq-platform/ui/components/icon";
import { SiteHeading, SiteLead } from "@cpq-platform/ui/components/site-section";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { siteMetadata } from "@/components/site/page-metadata";
import { SiteRequest } from "@/components/site/site-request";

const points = ["person", "product", "data"] as const;

export const generateMetadata = ({ params }: PageProps<"/[locale]/demo">) => siteMetadata(params, "Demo");

/** Board A2: what the demo is, and the form that asks for one. */
export default async function DemoPage({ params }: PageProps<"/[locale]/demo">) {
  setRequestLocale((await params).locale);
  const t = await getTranslations("Demo");
  return (
    <SiteRequest kind="demo">
      <div className="flex flex-col gap-4.5">
        <SiteHeading level={1} eyebrow={t("eyebrow")}>
          {t("title")}
        </SiteHeading>
        <SiteLead>{t("lead")}</SiteLead>
        <ul className="flex flex-col gap-4.5">
          {points.map((key) => (
            <li key={key} className="flex gap-2.5 text-lead">
              <Icon name="check" size={18} className="mt-0.5" />
              {t(`points.${key}`)}
            </li>
          ))}
        </ul>
      </div>
    </SiteRequest>
  );
}
