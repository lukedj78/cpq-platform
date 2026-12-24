import { can, modelService } from "@cpq-platform/services";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { ProductSettings } from "./_components/product-settings";

/** Board D22: the product's settings. In R1 its name, its code and «Archivia il prodotto». */
export default async function ProductSettingsPage({ params }: PageProps<"/[locale]/app/products/[id]/settings">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const overview = await found(modelService.getOverview(getDb(), ctx, id));
  return (
    <ProductSettings
      productId={id}
      code={productCode(overview.key)}
      name={overview.name}
      canEdit={can(ctx, "model:edit")}
    />
  );
}
