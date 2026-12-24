import { Card, CardDescription, CardTitle } from "@cpq-platform/ui/components/card";
import { Icon } from "@cpq-platform/ui/components/icon";
import { SiteHeading, SiteLead, SiteSection } from "@cpq-platform/ui/components/site-section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { siteMetadata } from "@/components/site/page-metadata";
import { SiteButton } from "@/components/site/site-button";

const points = [
  { key: "eu", icon: "map-pin" },
  { key: "encryption", icon: "lock" },
  { key: "log", icon: "list" },
  { key: "ai", icon: "sparkles" },
  { key: "signIn", icon: "fingerprint" },
  { key: "support", icon: "user-lock" },
] as const;

const providers = ["vercel", "neon", "resend", "gateway"] as const;

export const generateMetadata = ({ params }: PageProps<"/[locale]/trust">) => siteMetadata(params, "Trust");

/** Board A9: how data is kept today, the exceptions included (ADR 0006: eve while it is on trial), and by whom. */
export default async function TrustPage({ params }: PageProps<"/[locale]/trust">) {
  setRequestLocale((await params).locale);
  const t = await getTranslations("Trust");
  return (
    <>
      <SiteSection size="title">
        <SiteHeading level={1} eyebrow={t("eyebrow")}>
          {t("title")}
        </SiteHeading>
        <SiteLead>{t("lead")}</SiteLead>
      </SiteSection>
      <SiteSection size="after-title">
        <div className="grid gap-4 md:grid-cols-3">
          {points.map(({ key, icon }) => (
            <Card key={key} size="feature">
              <Icon name={icon} />
              <CardTitle>{t(`points.${key}.title`)}</CardTitle>
              <CardDescription>{t(`points.${key}.text`)}</CardDescription>
            </Card>
          ))}
        </div>
        <div className="flex flex-wrap gap-2.5">
          <SiteButton variant="outline" href="/legal/privacy">
            <Icon name="file" />
            {t("privacy")}
          </SiteButton>
          <SiteButton variant="outline" href="/contact?topic=security">
            <Icon name="mail" />
            {t("write")}
          </SiteButton>
        </div>
      </SiteSection>
      {/* On a phone the privacy notice lists them, one button away: the board leaves the table out. */}
      <SiteSection tone="subtle" className="max-md:hidden">
        <SiteHeading>{t("providersTitle")}</SiteHeading>
        <Table className="mb-0.5">
          <TableHeader>
            <TableRow>
              <TableHead>{t("provider")}</TableHead>
              <TableHead>{t("does")}</TableHead>
              <TableHead>{t("where")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {providers.map((key) => (
              <TableRow key={key}>
                <TableCell>{t(`providers.${key}.name`)}</TableCell>
                <TableCell>{t(`providers.${key}.does`)}</TableCell>
                <TableCell>{t(`providers.${key}.where`)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </SiteSection>
    </>
  );
}
