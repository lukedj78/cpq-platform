import { getTranslations } from "next-intl/server";
import { ConsolePage } from "@/components/platform/console-frame";
import { TenantsSection } from "../_components/tenants-section";

/** Board P25: what a new tenant starts with, a section of the console's Impostazioni. */
export default async function PlatformTenantSettingsPage() {
  const t = await getTranslations("PlatformSettings");
  return (
    <>
      <ConsolePage
        crumb={t("sections.tenants")}
        title={t("sections.tenants")}
        detail={t("title")}
        back="/platform/settings"
      />
      <TenantsSection />
    </>
  );
}
