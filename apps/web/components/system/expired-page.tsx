import { platformSettingsService } from "@cpq-platform/services";
import { Button } from "@cpq-platform/ui/components/button";
import { getFormatter, getTranslations } from "next-intl/server";
import { SystemPage } from "@/components/system/system-page";
import { Link } from "@/i18n/navigation";
import { getDb } from "@/lib/server/db";

/**
 * Board Z7: a link that no longer opens anything. One to get back in is asked for again on the recovery page; an
 * invitation (`invitation`), of whoever sent it.
 */
export async function ExpiredPage({ invitation = false }: { invitation?: boolean }) {
  const [t, invite, system, format, security] = await Promise.all([
    getTranslations("ExpiredPage"),
    getTranslations("Invite"),
    getTranslations("SystemPage"),
    getFormatter(),
    platformSettingsService.securityForAuth(getDb()),
  ]);
  return (
    <SystemPage
      icon="clock"
      eyebrow={t("eyebrow")}
      title={invitation ? invite("expiredTitle") : t("title")}
      text={invitation ? invite("invalid") : t("text", { days: security.inviteDays, minutes: security.codeMinutes })}
      code="410"
      stamp={format.dateTime(new Date(), { dateStyle: "medium", timeStyle: "short" })}
      actions={
        <Button render={<Link href={invitation ? "/app" : "/sign-in/recover"} />}>
          {invitation ? system("home") : t("again")}
        </Button>
      }
    />
  );
}
