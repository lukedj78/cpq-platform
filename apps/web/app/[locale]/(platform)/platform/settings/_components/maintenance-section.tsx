import { platformCan } from "@cpq-platform/auth/permissions";
import { maintenanceAt, maintenanceMinuteChoices, platformSettingsService } from "@cpq-platform/services";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";
import { MaintenanceForm } from "./maintenance-form";

/** Board P26: stop the platform for tenants, or warn them ahead. */
export async function MaintenanceSection() {
  const ctx = await getPlatformContext();
  const [t, snapshot, general] = await Promise.all([
    getTranslations("PlatformSettings"),
    platformSettingsService.read(getDb(), ctx, "maintenance"),
    platformSettingsService.general(getDb(), ctx),
  ]);
  return (
    <div className="flex flex-col gap-4.5">
      <PageHeader
        className="max-md:hidden"
        as="h2"
        size="section"
        title={t("sections.maintenance")}
        description={t("maintenance.description")}
      />
      <MaintenanceForm
        values={snapshot.values}
        minuteChoices={[...maintenanceMinuteChoices]}
        active={maintenanceAt(snapshot.values, new Date()).active}
        canSave={platformCan(ctx.role, { settings: ["update"] })}
        timeZone={general.values.timeZone}
        updatedAt={snapshot.updatedAt?.toISOString() ?? null}
        updatedByName={snapshot.updatedByName}
      />
    </div>
  );
}
