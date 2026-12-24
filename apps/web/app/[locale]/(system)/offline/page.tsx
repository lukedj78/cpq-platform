import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";
import { SystemPage } from "@/components/system/system-page";

/**
 * Board Z6: the browser has no connection. The service worker (public/sw.js) keeps this page and shows it, without its
 * scripts, at the address that could not be reached: the button is a link to that same address.
 */
export default function OfflinePage() {
  const t = useTranslations("OfflinePage");
  return (
    <SystemPage
      icon="wifi-off"
      eyebrow={t("eyebrow")}
      title={t("title")}
      text={t("text")}
      code="—"
      actions={
        // biome-ignore lint/a11y/useValidAnchor: an empty address is the page's own, loaded again without a script.
        <Button render={<a href="" />}>
          <Icon name="rotate-cw" />
          {t("retry")}
        </Button>
      }
    />
  );
}
