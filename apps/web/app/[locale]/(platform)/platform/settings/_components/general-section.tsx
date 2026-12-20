import { platformCan } from "@cpq-platform/auth/permissions";
import { readEnv } from "@cpq-platform/config";
import { platformLocales, platformSettingsService, platformTimeZones } from "@cpq-platform/services";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";
import { GeneralForm } from "./general-form";

/** Board P21: the platform's name, address, language and contacts, saved for every tenant. */
export async function GeneralSection() {
  const ctx = await getPlatformContext();
  const [t, snapshot] = await Promise.all([
    getTranslations("PlatformSettings"),
    platformSettingsService.general(getDb(), ctx),
  ]);
  return (
    <div className="flex flex-col gap-4.5">
      <PageHeader
        className="max-md:hidden"
        as="h2"
        size="section"
        title={t("sections.general")}
        description={t("general.description")}
      />
      <GeneralForm
        values={snapshot.values}
        appUrl={readEnv().APP_URL}
        locales={[...platformLocales]}
        timeZones={[...platformTimeZones]}
        canSave={platformCan(ctx.role, { settings: ["update"] })}
        updatedAt={snapshot.updatedAt?.toISOString() ?? null}
        updatedByName={snapshot.updatedByName}
      />
    </div>
  );
}
