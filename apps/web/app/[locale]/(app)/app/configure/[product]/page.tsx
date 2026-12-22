import { modelService, sceneService } from "@cpq-platform/services";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { Configurator } from "./_components/configurator";

/**
 * Wireframes G2 (configurator), G3 (why a value is unavailable) and G26 (the 3D view, when the product's pack
 * brings a part library), on the latest published version.
 */
export default async function ConfigurePage({ params }: PageProps<"/[locale]/app/configure/[product]">) {
  const { product } = await params;
  const ctx = await getServiceContext();
  const [version, library] = await found(
    Promise.all([
      modelService.getLatestVersion(getDb(), ctx, product),
      sceneService.partLibrary(getDb(), ctx, product),
    ]),
  );
  return (
    <Configurator
      productName={version.productName}
      productCode={productCode(version.productKey)}
      versionSha={version.sha}
      versionId={version.id}
      versionNumber={version.number}
      document={version.document}
      library={library}
      today={new Date().toISOString().slice(0, 10)}
    />
  );
}
