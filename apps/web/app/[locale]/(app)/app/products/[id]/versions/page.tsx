import { modelService } from "@cpq-platform/services";
import { getFormatter } from "next-intl/server";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { VersionHistoryView } from "./_components/version-history";

/** Wireframe D11: the draft under way and the published versions, each to open or compare (D26). */
export default async function VersionsPage({ params }: PageProps<"/[locale]/app/products/[id]/versions">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const db = getDb();
  const format = await getFormatter();
  const [overview, history] = await Promise.all([
    modelService.getOverview(db, ctx, id),
    modelService.versionHistory(db, ctx, id),
  ]);
  return (
    <VersionHistoryView
      productId={id}
      code={productCode(overview.key)}
      label={overview.name}
      draft={history.draft}
      versions={history.versions.map((v) => ({
        id: v.id,
        number: v.number,
        sha: v.sha,
        approvedBy: v.approvedBy,
        configurations: v.configurations,
        date: format.dateTime(v.publishedAt, { day: "numeric", month: "short", year: "numeric" }),
        day: format.dateTime(v.publishedAt, { day: "numeric", month: "short" }),
      }))}
    />
  );
}
