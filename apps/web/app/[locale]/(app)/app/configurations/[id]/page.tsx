import { configurationService } from "@cpq-platform/services";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { Configurator } from "../../configure/[product]/_components/configurator";

/** A saved configuration reopens on the version it was made on (G1 → G2). */
export default async function ConfigurationPage({ params }: PageProps<"/[locale]/app/configurations/[id]">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const c = await configurationService.get(getDb(), ctx, id);
  return (
    <Configurator
      key={c.id}
      productName={c.productName}
      productCode={productCode(c.productKey)}
      versionSha={c.versionSha}
      versionId={c.versionId}
      versionNumber={c.versionNumber}
      document={c.document}
      today={new Date().toISOString().slice(0, 10)}
      saved={{ id: c.id, code: c.code, name: c.name, selections: c.selections, outdated: c.outdated }}
    />
  );
}
