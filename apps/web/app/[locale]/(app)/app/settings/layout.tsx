import { can, type Permission } from "@cpq-platform/services";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { getServiceContext } from "@/lib/server/context";
import { SettingsFrame } from "./_components/settings-frame";
import { SettingsNav } from "./_components/settings-nav";

/** The sections only some roles open. */
const needs: Record<string, Permission> = {
  organization: "organization:update",
  industryPacks: "organization:update",
  apiKeys: "apiKey:manage",
  agents: "apiKey:manage",
  webhooks: "webhook:manage",
  widget: "widget:manage",
  activityLog: "audit:read",
  brand: "brand:manage",
  ai: "ai:manage",
};

/** Wireframe C2: the settings' title, their sections down the left, the open section beside them. */
export default async function SettingsLayout({ children }: { children: ReactNode }) {
  const [t, ctx] = await Promise.all([getTranslations("Settings"), getServiceContext()]);
  const closed = Object.keys(needs).filter((key) => !can(ctx, needs[key] as Permission));
  return (
    <main className="group/settings flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <SettingsFrame
        title={<PageHeader className="max-md:hidden" title={t("title")} />}
        nav={<SettingsNav closed={closed} />}
      >
        {children}
      </SettingsFrame>
    </main>
  );
}
