import { getTranslations } from "next-intl/server";
import { ConsolePage } from "@/components/platform/console-frame";
import { AiSection } from "../_components/ai-section";

/** Board P24: the model eve uses and what it may spend, a section of the console's Impostazioni. */
export default async function PlatformAiSettingsPage() {
  const t = await getTranslations("PlatformSettings");
  return (
    <>
      <ConsolePage crumb={t("sections.ai")} title={t("sections.ai")} detail={t("title")} back="/platform/settings" />
      <AiSection />
    </>
  );
}
