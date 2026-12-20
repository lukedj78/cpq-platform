import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { PlatformSettingsNav } from "./_components/settings-nav";

/** Boards P21-P26: the platform's settings, their sections down the left, the open section beside them. */
export default async function PlatformSettingsLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations("PlatformSettings");
  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader
        className="max-md:hidden"
        title={t("title")}
        actions={
          <Button variant="outline" aria-disabled title={t("soon")}>
            <Icon name="clock" />
            {t("history")}
          </Button>
        }
      />
      <div className="flex gap-10">
        <PlatformSettingsNav />
        <div className="flex min-w-0 max-w-220 flex-1 flex-col">{children}</div>
      </div>
    </main>
  );
}
