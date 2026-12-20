import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { SettingsNav } from "./_components/settings-nav";

/** Wireframe C2: the settings' title, their sections down the left, the open section beside them. */
export default async function SettingsLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations("Settings");
  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader className="max-md:hidden" title={t("title")} />
      <div className="flex flex-1 gap-10">
        <SettingsNav />
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>
    </main>
  );
}
