import { modelService } from "@cpq-platform/services";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { Configurator } from "./_components/configurator";

/** Wireframes G2 (configurator) and G3 (why a value is unavailable), on the latest published version. */
export default async function ConfigurePage({ params }: PageProps<"/[locale]/app/configure/[product]">) {
  const { product } = await params;
  const ctx = await getServiceContext();
  const version = await modelService.getLatestVersion(getDb(), ctx, product);
  return (
    <Configurator
      productName={version.productName}
      productCode={productCode(version.productKey)}
      versionSha={version.sha}
      versionId={version.id}
      versionNumber={version.number}
      document={version.document}
      today={new Date().toISOString().slice(0, 10)}
    />
  );
}
