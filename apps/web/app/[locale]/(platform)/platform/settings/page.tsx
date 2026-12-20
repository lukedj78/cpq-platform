import { Card } from "@cpq-platform/ui/components/card";
import { Icon } from "@cpq-platform/ui/components/icon";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { GeneralSection } from "./_components/general-section";
import { platformSettingsSections } from "./_components/sections";

/** Board P21: on a computer the general section; on a phone the list of sections, each its own page. */
export default async function PlatformSettingsPage() {
  const t = await getTranslations("PlatformSettings");
  return (
    <>
      <ul className="flex flex-col gap-3.5 md:hidden">
        {platformSettingsSections.map((s) => {
          const inner = (
            <span className="flex items-center gap-2.5">
              <span className="flex-1 font-label">{t(`sections.${s.key}`)}</span>
              <Icon name="chevron-right" />
            </span>
          );
          return (
            <li key={s.key}>
              {s.href ? (
                <Card padding="row" render={<Link href={s.href} />}>
                  {inner}
                </Card>
              ) : (
                <Card padding="row" aria-disabled title={t("soon")}>
                  {inner}
                </Card>
              )}
            </li>
          );
        })}
      </ul>
      <div className="max-md:hidden">
        <GeneralSection />
      </div>
    </>
  );
}
