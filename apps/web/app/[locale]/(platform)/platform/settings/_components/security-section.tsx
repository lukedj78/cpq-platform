import { platformCan } from "@cpq-platform/auth/permissions";
import { platformSettingsService } from "@cpq-platform/services";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";
import { SecurityForm } from "./security-form";

/** Board P22: how people get into the platform and for how long, used by sign-in from the next request. */
export async function SecuritySection() {
  const ctx = await getPlatformContext();
  const [t, snapshot, general] = await Promise.all([
    getTranslations("PlatformSettings"),
    platformSettingsService.read(getDb(), ctx, "security"),
    platformSettingsService.general(getDb(), ctx),
  ]);
  return (
    <div className="flex flex-col gap-4.5">
      <PageHeader
        className="max-md:hidden"
        as="h2"
        size="section"
        title={t("sections.security")}
        description={t("security.description")}
      />
      <SecurityForm
        values={snapshot.values}
        canSave={platformCan(ctx.role, { settings: ["update"] })}
        timeZone={general.values.timeZone}
        updatedAt={snapshot.updatedAt?.toISOString() ?? null}
        updatedByName={snapshot.updatedByName}
      />
    </div>
  );
}
