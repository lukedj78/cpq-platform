import { ServiceError, widgetService } from "@cpq-platform/services";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/server/db";
import { Unavailable } from "./_components/unavailable";
import { Widget } from "./_components/widget";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Widget");
  return { title: t("title"), robots: { index: false } };
}

/**
 * Boards H1-H3 and H8: the configurator on the customer's site, shown inside their page by widget.js (or an
 * iframe). Public: no session, the organization comes from its slug and only what it put in its widget loads.
 */
export default async function WidgetPage({ params }: PageProps<"/[locale]/embed/[org]/[product]">) {
  const { org, product } = await params;
  const today = new Date().toISOString().slice(0, 10);
  try {
    const w = await widgetService.load(getDb(), { organizationSlug: org, productKey: product, date: today });
    return (
      <Widget
        organizationSlug={org}
        organizationName={w.organizationName}
        productKey={w.productKey}
        productName={w.productName}
        versionId={w.versionId}
        document={w.document}
        orgPriceList={w.orgPriceList}
        library={w.library}
        showPrice={w.showPrice}
        today={today}
      />
    );
  } catch (e) {
    if (e instanceof ServiceError && e.code === "not_found") return <Unavailable />;
    throw e;
  }
}
