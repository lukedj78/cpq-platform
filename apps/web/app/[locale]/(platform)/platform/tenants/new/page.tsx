import { platformCan } from "@cpq-platform/auth/permissions";
import {
  capabilityRegistry,
  platformPackService,
  platformSettingsService,
  tenantDefaults,
} from "@cpq-platform/services";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ConsolePage } from "@/components/platform/console-frame";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";
import { NewTenantForm } from "./_components/new-tenant-form";

const names: Record<string, string> = { cpq: "CPQ", eve: "eve", widget: "Widget", api: "API", sdk: "SDK", mcp: "MCP" };

/** Board P3: a new tenant for a customer: the organization, its plan and pack, the owner's invitation. */
export default async function NewTenantPage() {
  const ctx = await getPlatformContext();
  if (!platformCan(ctx.role, { tenant: ["create"] })) notFound();
  const t = await getTranslations("PlatformNewTenant");
  const [packs, defaults] = await Promise.all([
    platformPackService.list(getDb(), ctx).catch(() => []),
    platformSettingsService.tenantDefaults(getDb()),
  ]);
  // Board P25: once the platform has chosen what a new tenant starts with, the form starts from it.
  const chosen = JSON.stringify(defaults) !== JSON.stringify(tenantDefaults);
  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <ConsolePage crumb={t("crumb")} title={t("title")} detail={t("detail")} back="/platform/tenants" />
      <PageHeader className="max-md:hidden" title={t("title")} description={t("description")} />
      <NewTenantForm
        packs={packs
          .filter((p) => p.published !== null)
          .map((p) => ({ id: p.id, label: t("packLabel", { name: p.name, version: p.published ?? 1 }) }))}
        capabilities={capabilityRegistry.map((c) => ({
          name: names[c.key] ?? c.key,
          on: defaults.capabilities[c.key],
        }))}
        initial={chosen ? { plan: defaults.plan, packId: defaults.packId, trial: defaults.trialDays > 0 } : undefined}
      />
    </main>
  );
}
