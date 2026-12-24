import { can, modelService, widgetService } from "@cpq-platform/services";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { NoAccess } from "@/components/app/no-access";
import { productCode } from "@/lib/product-code";
import { getAuth } from "@/lib/server/auth";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { WidgetSettings } from "./_components/widget-settings";

/** The app's own address, where widget.js and the widget's pages are served from. */
function originOf(h: Headers) {
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Wireframe C8: the configurator widget on the organization's own site. Owners and admins. */
export default async function WidgetSettingsPage() {
  const ctx = await getServiceContext();
  if (!can(ctx, "widget:manage")) return <NoAccess role={ctx.role} needed="admin" support={ctx.readOnly ?? false} />;
  const db = getDb();
  const requestHeaders = await headers();
  const [t, locale, settings, products, org] = await Promise.all([
    getTranslations("WidgetSettings"),
    getLocale(),
    widgetService.getSettings(db, ctx),
    modelService.listProducts(db, ctx),
    getAuth().api.getFullOrganization({ headers: requestHeaders }),
  ]);
  return (
    <>
      <FramePage crumb={t("title")} title={t("title")} back="/app" />
      <div className="flex flex-1 flex-col gap-5 max-md:gap-3.5">
        <PageHeader
          className="max-md:hidden"
          as="h2"
          size="section"
          title={t("title")}
          description={t("description")}
        />
        <WidgetSettings
          products={products.map((p) => ({ id: p.id, key: p.key, name: p.name, code: productCode(p.key) }))}
          initial={{
            showPrice: settings.showPrice,
            productIds: settings.productIds,
            allowedDomains: settings.allowedDomains,
          }}
          origin={originOf(requestHeaders)}
          organizationSlug={org?.slug ?? ""}
          locale={locale}
        />
      </div>
    </>
  );
}
