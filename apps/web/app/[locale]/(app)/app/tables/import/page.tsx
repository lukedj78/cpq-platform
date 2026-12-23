import { dataTableService } from "@cpq-platform/services";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { ImportTable } from "../_components/import-table";

/** Board D19: a sheet from Excel into a new table, or (D29 «Importa da Excel», `?into=`) in place of a table's rows. */
export default async function ImportTablePage({ searchParams }: PageProps<"/[locale]/app/tables/import">) {
  const { into } = await searchParams;
  const ctx = await getServiceContext();
  const db = getDb();
  const [tables, target] = await Promise.all([
    dataTableService.list(db, ctx),
    typeof into === "string" ? found(dataTableService.get(db, ctx, into)) : null,
  ]);
  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <ImportTable
        names={tables.map((x) => x.name)}
        into={target ? { id: target.id, name: target.name, label: target.label, columns: target.columns } : null}
      />
    </main>
  );
}
