"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Icon, type IconName } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

/**
 * The settings' sections, as board C2 lists them; R1's not built yet keep their place, disabled. A later release's
 * section appears only once it is built (screen inventory: hidden until it ships, never a disabled teaser): Brand
 * (C38) is; AI (C14) is; Domain, Roles, Workspace and Data join here when their pages exist.
 */
const sections: { key: string; icon: IconName; href?: string }[] = [
  { key: "organization", icon: "landmark", href: "/app/settings" },
  { key: "members", icon: "users", href: "/app/settings/members" },
  { key: "capabilities", icon: "grid-2x2", href: "/app/settings/capabilities" },
  { key: "apiKeys", icon: "key", href: "/app/settings/api-keys" },
  { key: "webhooks", icon: "workflow", href: "/app/settings/webhooks" },
  { key: "widget", icon: "globe", href: "/app/settings/widget" },
  { key: "activityLog", icon: "list", href: "/app/settings/audit" },
  { key: "industryPacks", icon: "package", href: "/app/settings/packs" },
  { key: "brand", icon: "palette", href: "/app/settings/brand" },
  { key: "ai", icon: "sparkles", href: "/app/settings/ai" },
  // F6.3.6: no board of its own yet; last, so the sections the boards show keep their place.
  { key: "agents", icon: "bot", href: "/app/settings/agents" },
];

/** `closed`: the sections this person's role doesn't open; they are left out. */
export function SettingsNav({ closed }: { closed: string[] }) {
  const t = useTranslations("Settings");
  const pathname = usePathname();
  return (
    <nav aria-label={t("sectionsLabel")} className="flex w-55 flex-none flex-col gap-0.5 max-md:hidden">
      {sections
        .filter((s) => !closed.includes(s.key))
        .map((s) =>
          s.href ? (
            <Button
              key={s.key}
              variant="settings"
              aria-current={
                (s.href === "/app/settings" ? pathname === s.href : pathname.startsWith(s.href)) ? "page" : undefined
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
