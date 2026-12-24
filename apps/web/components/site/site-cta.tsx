import { Card, CardDescription, CardTitle } from "@cpq-platform/ui/components/card";
import { SiteSection } from "@cpq-platform/ui/components/site-section";
import { useTranslations } from "next-intl";
import { SiteButton } from "./site-button";

/** The closing call of the public pages: the ink card with the way to a demo. */
export function SiteCta() {
  const t = useTranslations("Site");
  return (
    <SiteSection>
      <Card variant="ink" className="md:flex-row md:items-center">
        <div className="flex flex-1 flex-col gap-2">
          <CardTitle size="cta" render={(props) => <h2 {...props} />}>
            {t("cta.title")}
          </CardTitle>
          <CardDescription>{t("cta.text")}</CardDescription>
        </div>
        <SiteButton href="/demo">{t("demo")}</SiteButton>
      </Card>
    </SiteSection>
  );
}
