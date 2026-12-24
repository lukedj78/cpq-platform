import { can, customerService, modelService, priceListService, sceneService } from "@cpq-platform/services";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { Configurator } from "./_components/configurator";

/**
 * Wireframes G2 (configurator), G3 (why a value is unavailable) and G26 (the 3D view, when the product's pack
 * brings a part library), on the latest published version.
 */
export default async function ConfigurePage({ params, searchParams }: PageProps<"/[locale]/app/configure/[product]">) {
  const { product } = await params;
  const { customer: asked } = await searchParams;
  const ctx = await getServiceContext();
  const today = new Date().toISOString().slice(0, 10);
  // Who it is for, from their page (G7); an address that names nobody configures for nobody in particular.
  const customer = typeof asked === "string" ? await customerService.get(getDb(), ctx, asked).catch(() => null) : null;
  const [version, library, orgPriceList] = await found(
    Promise.all([
      modelService.getLatestVersion(getDb(), ctx, product),
      sceneService.partLibrary(getDb(), ctx, product),
      priceListService.forConfigurator(getDb(), ctx, { date: today, customerId: customer?.id }),
    ]),
  );
  return (
    <Configurator
      productId={product}
      productName={version.productName}
      productCode={productCode(version.productKey)}
      versionSha={version.sha}
      versionId={version.id}
      versionNumber={version.number}
      document={version.document}
      orgPriceList={orgPriceList}
      library={library}
      today={today}
      sells={can(ctx, "quote:create")}
      customer={customer ? { id: customer.id, name: customer.name } : undefined}
    />
  );
}
