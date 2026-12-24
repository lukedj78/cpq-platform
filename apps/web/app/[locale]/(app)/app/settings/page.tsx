import {
  brandService,
  can,
  organizationCurrencies,
  organizationSettingsService,
  organizationVatRates,
} from "@cpq-platform/services";
import { getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { NoAccess } from "@/components/app/no-access";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { OrganizationForm } from "./_components/organization-form";

/** Wireframe C9: the organization's data and what new documents start from. Owners and admins. */
export default async function OrganizationSettingsPage() {
  const ctx = await getServiceContext();
  if (!can(ctx, "organization:update"))
    return <NoAccess role={ctx.role} needed="admin" support={ctx.readOnly ?? false} />;
  const db = getDb();
  const [t, organization, brand] = await Promise.all([
    getTranslations("OrganizationSettings"),
    organizationSettingsService.read(db, ctx),
    brandService.read(db, ctx),
  ]);
  return (
    <>
      <FramePage crumb={t("title")} title={t("title")} back="/app" />
      <OrganizationForm
        initial={organization}
        logo={brand.logoLight}
        currencies={[...organizationCurrencies]}
        vatRates={[...organizationVatRates]}
      />
    </>
  );
}
