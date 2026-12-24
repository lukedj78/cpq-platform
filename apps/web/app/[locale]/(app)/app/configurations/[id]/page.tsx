import { can, configurationService, priceListService, sceneService } from "@cpq-platform/services";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { Configurator } from "../../configure/[product]/_components/configurator";

/** A saved configuration reopens on the version it was made on (G1 → G2). */
export default async function ConfigurationPage({ params }: PageProps<"/[locale]/app/configurations/[id]">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const c = await found(configurationService.get(getDb(), ctx, id));
  const today = new Date().toISOString().slice(0, 10);
  // Drawn as when it was made (board G26), on its own version.
  const [library, orgPriceList] = await Promise.all([
    sceneService.partLibrary(getDb(), ctx, c.productId, c.versionId),
    priceListService.forConfigurator(getDb(), ctx, { date: today, configurationId: c.id }),
  ]);
  return (
    <Configurator
      key={c.id}
      // eve proposes on the latest version: a configuration kept on an older one is not hers to change (F4.9).
      productId={c.outdated ? undefined : c.productId}
      productName={c.productName}
      productCode={productCode(c.productKey)}
      versionSha={c.versionSha}
      versionId={c.versionId}
      versionNumber={c.versionNumber}
      document={c.document}
      orgPriceList={orgPriceList}
      library={library}
      today={today}
      sells={can(ctx, "quote:create")}
      saved={{ id: c.id, code: c.code, name: c.name, selections: c.selections, outdated: c.outdated }}
    />
  );
}
