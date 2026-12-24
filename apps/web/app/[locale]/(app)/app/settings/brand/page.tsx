import { brandService, can, platformSettingsService } from "@cpq-platform/services";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { NoAccess } from "@/components/app/no-access";
import { getAuth } from "@/lib/server/auth";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { BrandForm } from "./_components/brand-form";

/** Wireframe C38: the organization's brand (white label). Owners and admins. */
export default async function BrandSettingsPage() {
  const ctx = await getServiceContext();
  if (!can(ctx, "brand:manage")) return <NoAccess role={ctx.role} needed="admin" support={ctx.readOnly ?? false} />;
  const db = getDb();
  const requestHeaders = await headers();
  const [t, settings, brand, org, general] = await Promise.all([
    getTranslations("Brand"),
    getTranslations("Settings"),
    brandService.read(db, ctx),
    getAuth().api.getFullOrganization({ headers: requestHeaders }),
    platformSettingsService.publicGeneral(db),
  ]);
  return (
    <>
      <FramePage crumb={t("title")} title={t("title")} detail={settings("title")} back="/app" />
      <BrandForm initial={brand} organizationName={org?.name ?? ""} productName={general.values.productName} />
    </>
  );
}
