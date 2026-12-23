import type { TenantRow } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { getTranslations } from "next-intl/server";

/** Board P1 "Stato": attivo, prova with the days left, sospeso. */
export async function TenantStatus({ tenant, now }: { tenant: Pick<TenantRow, "status" | "trialEndsAt">; now: Date }) {
  const t = await getTranslations("PlatformTenants.status");
  if (tenant.status === "suspended") return <Badge variant="destructive">{t("suspended")}</Badge>;
  if (tenant.status === "trial") {
    const days = tenant.trialEndsAt
      ? Math.max(1, Math.ceil((tenant.trialEndsAt.getTime() - now.getTime()) / 86_400_000))
      : 0;
    return <Badge variant="warning">{t("trial", { days })}</Badge>;
  }
  return <Badge variant="success">{t("active")}</Badge>;
}
