import { dataTableService, modelService } from "@cpq-platform/services";
import { FramePage } from "@/components/app/app-frame";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { TableEditor } from "../_components/table-editor";

/** Board D29: a data table's rows, its typed columns, and the products and expressions that read it. */
export default async function DataTablePage({ params }: PageProps<"/[locale]/app/tables/[id]">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const db = getDb();
  const [table, packs] = await Promise.all([
    found(dataTableService.get(db, ctx, id)),
    modelService.listPacks(db, ctx).catch(() => []),
  ]);
  const pack = table.sourcePack
    ? (packs.find((p) => p.sector === table.sourcePack)?.packName ?? table.sourcePack)
    : null;
  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <FramePage crumb={table.label} title={table.label} detail={table.name} back="/app/tables" />
      <TableEditor table={table} pack={pack} canEdit={ctx.role !== "sales"} />
    </main>
  );
}
