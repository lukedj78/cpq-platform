import { can, modelService } from "@cpq-platform/services";
import { Card, CardContent } from "@cpq-platform/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { NewProductButton } from "./_components/new-product";

/** Wireframes D1 (products) and D21 (new product, blank for now). */
export default async function ProductsPage() {
  const ctx = await getServiceContext();
  const t = await getTranslations("Products");
  const products = await modelService.listProducts(getDb(), ctx);
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-medium">{t("title")}</h1>
          <p className="text-muted-foreground">{t("description")}</p>
        </div>
        {can(ctx, "model:edit") ? <NewProductButton packs={modelService.listPacks()} /> : null}
      </header>
      {products.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("name")}</TableHead>
                  <TableHead>{t("key")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Link href={`/app/products/${p.id}`} className="font-medium underline-offset-4 hover:underline">
                        {p.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <code className="font-mono text-sm text-muted-foreground">{p.key}</code>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
