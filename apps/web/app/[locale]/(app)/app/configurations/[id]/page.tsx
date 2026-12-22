import { configurationService, sceneService } from "@cpq-platform/services";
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
  // Drawn as when it was made (board G26), on its own version.
  const library = await sceneService.partLibrary(getDb(), ctx, c.productId, c.versionId);
  return (
    <Configurator
      key={c.id}
      productName={c.productName}
      productCode={productCode(c.productKey)}
      versionSha={c.versionSha}
      versionId={c.versionId}
      versionNumber={c.versionNumber}
      document={c.document}
      library={library}
      today={new Date().toISOString().slice(0, 10)}
      saved={{ id: c.id, code: c.code, name: c.name, selections: c.selections, outdated: c.outdated }}
    />
  );
}
