import { can, documentPolicy, documentPrefix, documentsService, modelService } from "@cpq-platform/services";
import { getFormatter } from "next-intl/server";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { SourcesView } from "./_components/sources-view";

/** Whole days between two dates, by the calendar: 0 today, 1 yesterday. */
const daysBetween = (a: Date, b: Date) =>
  Math.round(
    (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) /
      864e5,
  );

/** Board F10: the documents a product's model comes from; F2, the dialog that uploads more (?upload). */
export default async function SourcesPage({ params, searchParams }: PageProps<"/[locale]/app/products/[id]/sources">) {
  const { id } = await params;
  const { upload } = await searchParams;
  const ctx = await getServiceContext();
  const db = getDb();
  const format = await getFormatter();
  const now = new Date();
  const [overview, documents] = await found(
    Promise.all([modelService.getOverview(db, ctx, id), documentsService.list(db, ctx, { productId: id })]),
  );
  const canUpload = can(ctx, "model:edit");
  return (
    <SourcesView
      productId={id}
      code={productCode(overview.key)}
      label={overview.name}
      prefix={documentPrefix(ctx.organizationId)}
      policy={documentPolicy}
      canUpload={canUpload}
      uploading={upload !== undefined && canUpload}
      documents={documents.map((d) => ({
        id: d.id,
        name: d.name,
        kind: d.kind,
        pages: d.pages,
        uploaded: format.dateTime(d.createdAt, { day: "numeric", month: "short" }),
        daysAgo: daysBetween(d.createdAt, now),
      }))}
    />
  );
}
