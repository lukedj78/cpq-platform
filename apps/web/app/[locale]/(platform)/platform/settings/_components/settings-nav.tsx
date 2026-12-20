"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { platformSettingsSections } from "./sections";

/** The settings' sections beside the open one (boards P21-P26); on a phone the settings page lists them instead. */
export function PlatformSettingsNav() {
  const t = useTranslations("PlatformSettings");
  const pathname = usePathname();
  return (
    <nav aria-label={t("sectionsLabel")} className="flex w-55 flex-none flex-col gap-0.5 max-md:hidden">
      {platformSettingsSections.map((s) =>
        s.href ? (
          <Button
            key={s.key}
            variant="settings"
            // The settings' own address opens the general section.
            aria-current={
              pathname.startsWith(s.href) || (s.key === "general" && pathname === "/platform/settings")
                ? "page"
                : undefined
            }
            render={<Link href={s.href} />}
          >
            <Icon name={s.icon} />
            {t(`sections.${s.key}`)}
          </Button>
        ) : (
          <Button key={s.key} variant="settings" aria-disabled title={t("soon")}>
            <Icon name={s.icon} />
            {t(`sections.${s.key}`)}
          </Button>
        ),
      )}
    </nav>
  );
}
