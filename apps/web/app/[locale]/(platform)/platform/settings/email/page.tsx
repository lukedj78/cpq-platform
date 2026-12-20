import { getTranslations } from "next-intl/server";
import { ConsolePage } from "@/components/platform/console-frame";
import { EmailSection } from "../_components/email-section";

/** Board P23: the platform's emails, a section of the console's Impostazioni. */
export default async function PlatformEmailSettingsPage() {
  const t = await getTranslations("PlatformSettings");
  return (
    <>
      <ConsolePage
        crumb={t("sections.email")}
        title={t("sections.email")}
        detail={t("title")}
        back="/platform/settings"
      />
      <EmailSection />
    </>
  );
}
