import { Badge } from "@cpq-platform/ui/components/badge";
import { Card, CardDescription, CardTitle } from "@cpq-platform/ui/components/card";
import { Icon } from "@cpq-platform/ui/components/icon";
import { SiteHeading, SiteLead, SiteSection } from "@cpq-platform/ui/components/site-section";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Sample } from "@/components/site/samples";
import { SiteButton } from "@/components/site/site-button";
import { SiteCta } from "@/components/site/site-cta";

/** The industry packs the platform ships, by the address of their page. */
const packs = {
  serramenti: { key: "windows", icon: "door-closed" },
  "tende-pergole": { key: "awnings", icon: "sun" },
} as const;

const includes = [
  { key: "models", icon: "package" },
  { key: "rules", icon: "ruler" },
  { key: "colours", icon: "palette" },
  { key: "drawing", icon: "layers" },
] as const;

const packOf = (address: string) => (Object.hasOwn(packs, address) ? packs[address as keyof typeof packs] : undefined);

export const generateStaticParams = () => Object.keys(packs).map((pack) => ({ pack }));

export async function generateMetadata({ params }: PageProps<"/[locale]/industries/[pack]">): Promise<Metadata> {
  const { locale, pack: address } = await params;
  const pack = packOf(address);
  if (!pack) return {};
  const t = await getTranslations({ locale, namespace: "Industry" });
  return { title: `${t(`${pack.key}.title`)} · CPQ Platform`, description: t(`${pack.key}.lead`) };
}

/** Board A7: what an industry pack brings, how the end customer sees it, whose prices they are. */
export default async function IndustryPage({ params }: PageProps<"/[locale]/industries/[pack]">) {
  const { locale, pack: address } = await params;
  const pack = packOf(address);
  if (!pack) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("Industry");
  const site = await getTranslations("Site");
  const home = await getTranslations("Home");
  return (
    <>
      <SiteSection>
        <Badge variant="neutral" className="self-start">
          <Icon name={pack.icon} />
          {t(`${pack.key}.chip`)}
        </Badge>
        <SiteHeading size="page">{t(`${pack.key}.title`)}</SiteHeading>
        <SiteLead>{t(`${pack.key}.lead`)}</SiteLead>
        <div className="flex flex-wrap gap-2.5">
          <SiteButton href="/demo">{site("demo")}</SiteButton>
          <SiteButton variant="outline" href="/demo/widget">
            <Icon name="circle-play" />
            {home("tryWidget")}
          </SiteButton>
        </div>
      </SiteSection>

      <SiteSection tone="subtle">
        <SiteHeading>{t("includesTitle")}</SiteHeading>
        <div className="grid gap-5 md:grid-cols-2">
          {includes.map(({ key, icon }) => (
            <Card key={key} size="feature">
              <Icon name={icon} />
              <CardTitle>{t(`${pack.key}.includes.${key}.title`)}</CardTitle>
              <CardDescription>{t(`${pack.key}.includes.${key}.text`)}</CardDescription>
            </Card>
          ))}
        </div>
      </SiteSection>

      <SiteSection>
        <SiteHeading>{t("customerTitle")}</SiteHeading>
        <div className="grid gap-5 md:grid-cols-[1.3fr_1fr]">
          <Sample kind="configurator" industry={pack.key} height="industry" />
          <Sample kind="widget" industry={pack.key} height="industry" />
        </div>
      </SiteSection>

      <SiteSection tone="subtle">
        <SiteHeading>{t("pricesTitle")}</SiteHeading>
        <SiteLead>{t("pricesText")}</SiteLead>
      </SiteSection>
      <SiteCta />
    </>
  );
}
