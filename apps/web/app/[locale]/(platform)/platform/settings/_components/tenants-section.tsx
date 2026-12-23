import { platformCan } from "@cpq-platform/auth/permissions";
import {
  capabilityRegistry,
  dataRegions,
  platformPackService,
  platformSettingsService,
  tenantPlans,
  trialDayChoices,
} from "@cpq-platform/services";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";
import { TenantsForm } from "./tenants-form";

/** Board P25: the plan, trial, region, proposed pack and functions a tenant starts with when it is created. */
export async function TenantsSection() {
  const ctx = await getPlatformContext();
  const db = getDb();
  const [t, snapshot, general, packs] = await Promise.all([
    getTranslations("PlatformSettings"),
    platformSettingsService.read(db, ctx, "tenants"),
    platformSettingsService.general(db, ctx),
    platformPackService.list(db, ctx).catch(() => []),
  ]);
  return (
    <div className="flex flex-col gap-4.5">
      <PageHeader
        className="max-md:hidden"
        as="h2"
        size="section"
        title={t("sections.tenants")}
        description={t("tenants.description")}
      />
      <TenantsForm
        values={snapshot.values}
        plans={[...tenantPlans]}
        trialDays={[...trialDayChoices]}
        regions={[...dataRegions]}
        packs={packs.filter((p) => p.published !== null).map((p) => ({ id: p.id, name: p.name }))}
        capabilities={capabilityRegistry.map((c) => c.key)}
        canSave={platformCan(ctx.role, { settings: ["update"] })}
        timeZone={general.values.timeZone}
        updatedAt={snapshot.updatedAt?.toISOString() ?? null}
        updatedByName={snapshot.updatedByName}
      />
    </div>
  );
}
