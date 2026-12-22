import { can, modelService } from "@cpq-platform/services";
import { Avatar } from "@cpq-platform/ui/components/avatar";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Empty, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { RestoreProductButton } from "../_components/restore-product";

/** Board D1 (Ar): the archived products (D22), each restorable by who may edit the catalogue. */
export default async function ArchivedProductsPage() {
  const ctx = await getServiceContext();
  const [t, locale] = await Promise.all([getTranslations("Products"), getLocale()]);
  const list = await modelService.listArchivedProducts(getDb(), ctx);
  const editor = can(ctx, "model:edit");
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" });

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader
        title={t("archivedTitle")}
        description={t("archivedDescription")}
        actions={
          <Button variant="outline" render={<Link href="/app/products" />}>
            <Icon name="chevron-left" />
            {t("title")}
          </Button>
        }
      />
      {list.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("archivedEmpty")}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="grid grid-cols-2 items-start gap-4 max-lg:grid-cols-1">
          {list.map((p) => (
            <li key={p.id}>
              <Card padding="lg">
                <Item size="sm" flush nowrap>
                  <Avatar size="lg" shape="square" tone="muted" aria-hidden="true">
                    <Icon name="package" />
                  </Avatar>
                  <ItemContent gap={0}>
                    <ItemTitle size="lg">{p.name}</ItemTitle>
                    <ItemDescription size="label">
                      {t("archivedLine", {
                        code: productCode(p.key),
                        by: p.archived.by ?? "none",
                        when: day.format(p.archived.at),
                      })}
                    </ItemDescription>
                  </ItemContent>
                  {editor ? (
                    <ItemActions>
                      <RestoreProductButton id={p.id} />
                    </ItemActions>
                  ) : null}
                </Item>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
