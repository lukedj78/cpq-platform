import { getTranslations } from "next-intl/server";
import { ConsolePage } from "@/components/platform/console-frame";
import { SecuritySection } from "../_components/security-section";

/** Board P22: access and security, a section of the console's Impostazioni. */
export default async function PlatformSecuritySettingsPage() {
  const t = await getTranslations("PlatformSettings");
  return (
    <>
      <ConsolePage
        crumb={t("sections.security")}
        title={t("sections.security")}
        detail={t("title")}
        back="/platform/settings"
      />
      <SecuritySection />
    </>
  );
}
