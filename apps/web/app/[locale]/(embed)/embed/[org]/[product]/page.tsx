import { ServiceError, widgetService } from "@cpq-platform/services";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/server/db";
import { allowedPage, blockedFrame, SHARE_PARAM, sharedSelections } from "@/lib/widget/share";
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
  const db = getDb();
  const origins = await widgetService.frameAncestors(db, org);
  // H8: inside a site the organization did not allow (the frame rule in proxy.ts lets this page through), say so.
  const asked = await headers();
  const self = new URL(process.env.APP_URL ?? `https://${asked.get("host")}`).origin;
  if (origins.length > 0 && blockedFrame(asked, self, origins)) {
    return <Unavailable reason="site" organizationName={await widgetService.organizationName(db, org)} />;
  }
  const page = allowedPage(one(query.page), origins);
  try {
    const w = await widgetService.load(db, { organizationSlug: org, productKey: product, date: today });
    // F6.8.6: a shared link opens on its choices; the link to share goes to the customer's page around the widget.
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
    if (e instanceof ServiceError && e.code === "not_found") {
      // H8: the product left the widget; the customer can still reach the company on its own site.
      const name = await widgetService.organizationName(db, org);
      return <Unavailable reason="product" organizationName={name} site={page ? new URL(page).origin : null} />;
    }
    throw e;
  }
}
