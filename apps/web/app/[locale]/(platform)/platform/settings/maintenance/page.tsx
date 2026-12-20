import { getTranslations } from "next-intl/server";
import { ConsolePage } from "@/components/platform/console-frame";
import { MaintenanceSection } from "../_components/maintenance-section";

/** Board P26: maintenance, a section of the console's Impostazioni. */
export default async function PlatformMaintenanceSettingsPage() {
  const t = await getTranslations("PlatformSettings");
  return (
    <>
      <ConsolePage
        crumb={t("sections.maintenance")}
        title={t("sections.maintenance")}
        detail={t("title")}
        back="/platform/settings"
      />
      <MaintenanceSection />
    </>
  );
}
