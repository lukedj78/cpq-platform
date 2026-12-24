import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import { getFormatter, getTranslations } from "next-intl/server";
import { SystemPage } from "@/components/system/system-page";
import { Link } from "@/i18n/navigation";

/** Board Z8: too many attempts to sign in from this address. `wait`: the seconds the server asked to wait. */
export default async function RateLimitedPage({ searchParams }: PageProps<"/[locale]/rate-limited">) {
  const { wait } = await searchParams;
  const [t, format] = await Promise.all([getTranslations("RateLimitedPage"), getFormatter()]);
  const asked = Number(wait);
  const seconds = Number.isInteger(asked) && asked > 0 && asked <= 3600 ? asked : 30;
  return (
    <SystemPage
      icon="clock"
      eyebrow={t("eyebrow")}
      title={t("title")}
      text={t("text", { seconds })}
      code="429"
      stamp={format.dateTime(new Date(), { dateStyle: "medium", timeStyle: "short" })}
      actions={
        <Button render={<Link href="/sign-in" />}>
          <Icon name="rotate-cw" />
          {t("retry")}
        </Button>
      }
    />
  );
}
