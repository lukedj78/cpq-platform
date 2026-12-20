import { getTranslations } from "next-intl/server";
import { ConsolePage } from "@/components/platform/console-frame";
import { GeneralSection } from "../_components/general-section";

/** Board P21's general section on its own address: where a phone opens it from the list. */
export default async function PlatformGeneralSettingsPage() {
  const t = await getTranslations("PlatformSettings");
  return (
    <>
      <ConsolePage
        crumb={t("sections.general")}
        title={t("sections.general")}
        detail={t("title")}
        back="/platform/settings"
      />
      <GeneralSection />
    </>
  );
}
