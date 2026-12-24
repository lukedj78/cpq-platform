import { Card } from "@cpq-platform/ui/components/card";
import { Icon } from "@cpq-platform/ui/components/icon";
import { SiteHeading, SiteLead } from "@cpq-platform/ui/components/site-section";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { siteMetadata } from "@/components/site/page-metadata";
import { SiteRequest } from "@/components/site/site-request";
import { isTopic } from "@/lib/site/request";

const desks = [
  { key: "sales", icon: "mail" },
  { key: "support", icon: "headset" },
  { key: "security", icon: "shield-check" },
] as const;

export const generateMetadata = ({ params }: PageProps<"/[locale]/contact">) => siteMetadata(params, "Contact");

/** Board A10: whom to write to, and the form. `?topic=` opens it on a subject (the security page's button). */
export default async function ContactPage({ params, searchParams }: PageProps<"/[locale]/contact">) {
  setRequestLocale((await params).locale);
  const { topic } = await searchParams;
  const t = await getTranslations("Contact");
  const form = await getTranslations("SiteForm");
  return (
    <SiteRequest kind="contact" topic={isTopic(topic) ? topic : undefined}>
      <div className="flex flex-col gap-3.5">
        <SiteHeading level={1} eyebrow={t("eyebrow")}>
          {t("title")}
        </SiteHeading>
        <SiteLead>{t("lead")}</SiteLead>
        {desks.map(({ key, icon }) => (
          <Card key={key} size="contact" className="flex-row">
            <Icon name={icon} size={20} />
            <div className="flex flex-col gap-1">
              <h2 className="font-medium">{form(`topics.${key}`)}</h2>
              <p className="text-ink-quiet">{t(key)}</p>
            </div>
          </Card>
        ))}
      </div>
    </SiteRequest>
  );
}
