import type { IconName } from "@cpq-platform/ui/components/icon";

/** Boards P21-P26's sections, in their order; the ones not built yet keep their place, disabled. */
export const platformSettingsSections: { key: string; icon: IconName; href?: string }[] = [
  { key: "general", icon: "settings", href: "/platform/settings/general" },
  { key: "security", icon: "lock", href: "/platform/settings/security" },
  { key: "email", icon: "mail", href: "/platform/settings/email" },
  { key: "ai", icon: "sparkles", href: "/platform/settings/ai" },
  { key: "tenants", icon: "landmark", href: "/platform/settings/tenants" },
  { key: "maintenance", icon: "wrench", href: "/platform/settings/maintenance" },
];
