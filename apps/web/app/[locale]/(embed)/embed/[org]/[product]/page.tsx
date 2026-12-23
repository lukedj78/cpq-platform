import { ServiceError, widgetService } from "@cpq-platform/services";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/server/db";
import { allowedPage, SHARE_PARAM, sharedSelections } from "@/lib/widget/share";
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
export default async function WidgetPage({ params, searchParams }: PageProps<"/[locale]/embed/[org]/[product]">) {
  const { org, product } = await params;
  const query = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const today = new Date().toISOString().slice(0, 10);
  try {
    const db = getDb();
    const w = await widgetService.load(db, { organizationSlug: org, productKey: product, date: today });
    // F6.8.6: a shared link opens on its choices; the link to share goes to the customer's page around the widget.
    const page = allowedPage(one(query.page), await widgetService.frameAncestors(db, org));
    const shared = sharedSelections(one(query[SHARE_PARAM]), w.document);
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
        initial={shared.selections}
        dropped={shared.dropped}
        sharePage={page}
        showPrice={w.showPrice}
        today={today}
      />
    );
  } catch (e) {
    if (e instanceof ServiceError && e.code === "not_found") return <Unavailable />;
    throw e;
  }
}
