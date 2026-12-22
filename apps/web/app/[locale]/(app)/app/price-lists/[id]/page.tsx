import { priceListService } from "@cpq-platform/services";
import { getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { PriceListForm } from "../_components/price-list-form";

/** Board D31: a price list's terms, who it applies to, and the engine trying it on a saved configuration. */
export default async function PriceListPage({ params }: PageProps<"/[locale]/app/price-lists/[id]">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const t = await getTranslations("PriceLists");
  const today = new Date().toISOString().slice(0, 10);
  const db = getDb();
  const row = await found(priceListService.get(db, ctx, id, today));
  const [rows, trial] = await Promise.all([
    priceListService.list(db, ctx, today),
    priceListService.trial(db, ctx, id, today).catch(() => null),
  ]);
  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <FramePage crumb={row.name} title={row.name} detail={t("eyebrow")} back="/app/price-lists" />
      <PriceListForm
        row={row}
        bases={rows.filter((r) => r.id !== id && !r.baseListId).map((r) => ({ id: r.id, name: r.name }))}
        names={rows.map((r) => r.name)}
        trial={trial}
        canEdit={ctx.role !== "sales"}
      />
    </main>
  );
}
