import { Badge } from "@cpq-platform/ui/components/badge";
import { Card, CardDescription, CardTitle } from "@cpq-platform/ui/components/card";
import { Icon } from "@cpq-platform/ui/components/icon";
import { NumberedStep, NumberedSteps } from "@cpq-platform/ui/components/numbered-step";
import { SiteEyebrow, SiteHeading, SiteLead, SiteSection } from "@cpq-platform/ui/components/site-section";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Sample } from "@/components/site/samples";
import { SiteButton } from "@/components/site/site-button";
import { SiteCta } from "@/components/site/site-cta";
import { Link } from "@/i18n/navigation";

const sectors = ["windows", "awnings", "pergolas", "doors", "furniture", "systems"] as const;
const pillars = [
  { key: "engine", icon: "cpu" },
  { key: "eve", icon: "sparkles" },
  { key: "approval", icon: "shield-check" },
] as const;
const steps = ["start", "adapt", "review", "publish"] as const;
const channels = ["widget", "api", "editor"] as const;
const packs = [
  { key: "windows", icon: "door-closed", href: "/industries/serramenti" },
  { key: "awnings", icon: "sun", href: "/industries/tende-pergole" },
  { key: "yours", icon: "plus", href: "/contact" },
] as const;

/** Board A1: what the product does, who decides what, how one starts, where the configurator goes, the sectors. */
export default async function HomePage({ params }: PageProps<"/[locale]">) {
  setRequestLocale((await params).locale);
  const t = await getTranslations("Home");
  const site = await getTranslations("Site");
  return (
    <>
      <SiteSection size="hero">
        <Badge variant="ai" className="self-start">
          <Icon name="sparkles" />
          {t("chip")}
        </Badge>
        <SiteHeading size="page">{t("title")}</SiteHeading>
        <SiteLead>{t("lead")}</SiteLead>
        <div className="flex flex-wrap gap-2.5">
          <SiteButton href="/demo">{site("demo")}</SiteButton>
          <SiteButton variant="outline" href="/demo/widget">
            <Icon name="circle-play" />
            {t("tryWidget")}
          </SiteButton>
        </div>
        <div className="mt-4 grid grid-cols-[1.3fr_1fr] gap-5 max-md:hidden">
          <Sample kind="configurator" height="hero" />
          <Sample kind="eve" height="hero" />
        </div>
      </SiteSection>

      <SiteSection tone="subtle" size="strip">
        <SiteEyebrow level={2} className="text-center">
          {t("madeFor")}
        </SiteEyebrow>
        <ul className="flex flex-wrap justify-center gap-5 text-lead font-medium text-muted-foreground md:gap-14">
          {sectors.map((key) => (
            <li key={key}>{t(`sectors.${key}`)}</li>
          ))}
        </ul>
      </SiteSection>

      <SiteSection>
        <SiteHeading eyebrow={t("howEyebrow")}>{t("howTitle")}</SiteHeading>
        <div className="grid gap-5 md:grid-cols-3">
          {pillars.map(({ key, icon }) => (
            <Card key={key} size="feature">
              <Icon name={icon} />
              <CardTitle>{t(`pillars.${key}.title`)}</CardTitle>
              <CardDescription>{t(`pillars.${key}.text`)}</CardDescription>
            </Card>
          ))}
        </div>
      </SiteSection>

      <SiteSection tone="subtle">
        <SiteHeading>{t("stepsTitle")}</SiteHeading>
        <NumberedSteps columns={4} variant="ruled">
          {steps.map((key, i) => (
            <NumberedStep key={key} number={i + 1} title={t(`steps.${key}.title`)}>
              {t(`steps.${key}.text`)}
            </NumberedStep>
          ))}
        </NumberedSteps>
      </SiteSection>

      <SiteSection>
        <SiteHeading>{t("channelsTitle")}</SiteHeading>
        <div className="grid gap-5 md:grid-cols-3">
          {channels.map((key) => (
            <div key={key} className="flex min-w-0 flex-col gap-3">
              <h3 className="font-medium">{t(`channels.${key}`)}</h3>
              <Sample kind={key} height="channel" />
            </div>
          ))}
        </div>
      </SiteSection>

      <SiteSection id="industries" tone="subtle">
        <SiteHeading eyebrow={t("packsEyebrow")}>{t("packsTitle")}</SiteHeading>
        <SiteLead>{t("packsLead")}</SiteLead>
        <div className="grid gap-5 md:grid-cols-3">
          {packs.map(({ key, icon, href }) => (
            <Card key={key} size="feature" render={<Link href={href} />}>
              <Icon name={icon} />
              <CardTitle>{t(`packs.${key}.title`)}</CardTitle>
              <CardDescription>{t(`packs.${key}.text`)}</CardDescription>
            </Card>
          ))}
        </div>
      </SiteSection>

      <SiteCta />
    </>
  );
}
