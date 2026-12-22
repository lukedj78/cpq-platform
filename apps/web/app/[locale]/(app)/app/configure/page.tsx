import { configuratorService, modelService } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardMedia } from "@cpq-platform/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getTranslations } from "next-intl/server";
import { ListToolbar } from "@/components/app/list-toolbar";
import { Link } from "@/i18n/navigation";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

/** Wireframe G18: the products sales configure from, each at its latest published version. */
export default async function ConfigureIndex({ searchParams }: PageProps<"/[locale]/app/configure">) {
  const params = await searchParams;
  const query = (Array.isArray(params.q) ? params.q[0] : params.q)?.trim().toLowerCase() ?? "";
  // From a customer's page (G7): the choice of the product keeps who it is for.
  const customer = Array.isArray(params.customer) ? params.customer[0] : params.customer;
  const open = (productId: string) =>
    `/app/configure/${productId}${customer ? `?customer=${encodeURIComponent(customer)}` : ""}`;
  const ctx = await getServiceContext();
  const t = await getTranslations("Configure");
  const [all, lines] = await Promise.all([
    modelService.listPublished(getDb(), ctx),
    configuratorService.list(getDb(), ctx),
  ]);
  // The configurators that have something to configure, each with how many; "all" or one of them is shown.
  const groups = lines
    .map((c) => ({ id: c.id, name: c.name, count: all.filter((p) => p.configuratorId === c.id).length }))
    .filter((c) => c.count > 0);
  const lineName = new Map(lines.map((c) => [c.id, c.name]));
  const asked = Array.isArray(params.view) ? params.view[0] : params.view;
  const view = groups.some((c) => c.id === asked) ? (asked as string) : "all";
  const products = all
    .filter((p) => view === "all" || p.configuratorId === view)
    .filter((p) => !query || p.name.toLowerCase().includes(query) || productCode(p.key).toLowerCase().includes(query));
  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader
        className="max-md:hidden"
        title={t("title")}
        description={t("description")}
        actions={
          <Button variant="outline" aria-disabled title={t("soon")}>
            <Icon name="qr-code" />
            {t("openByCode")}
          </Button>
        }
      />
      {all.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyDescription>{t("empty")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <ListToolbar
            search={{ label: t("search"), short: t("search") }}
            query={query}
            viewsLabel={t("views")}
            views={[
              { value: "all", label: t("viewAll", { count: all.length }) },
              ...groups.map((c) => ({ value: c.id, label: t("viewConfigurator", { name: c.name, count: c.count }) })),
            ]}
            view={view}
          />
          {products.length === 0 ? <p className="m-0 text-label text-muted-foreground">{t("noMatch")}</p> : null}
          <ul className="grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-md:hidden">
            {products.map((p) => (
              <li key={p.productId} className="flex">
                <Card padding="item" gap="snug" className="flex-1">
                  <CardMedia variant="placeholder">{t("photo")}</CardMedia>
                  <span className="flex items-center gap-2">
                    <span className="flex-1 font-label">{p.name}</span>
                    <Badge variant="success">{t("versionShort", { number: p.number })}</Badge>
                  </span>
                  <span className="text-caption text-muted-foreground">
                    <span className="font-mono">{productCode(p.key)}</span> · {lineName.get(p.configuratorId)}
                  </span>
                  <Button render={<Link href={open(p.productId)} />}>
                    <Icon name="sliders-horizontal" />
                    {t("open")}
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
          <ul className="flex flex-col gap-3.5 md:hidden">
            {products.map((p) => (
              <li key={p.productId}>
                <Item variant="card" size="sm" render={<Link href={open(p.productId)} />}>
                  <ItemMedia variant="cover" />
                  <ItemContent gap={0}>
                    <ItemTitle>{p.name}</ItemTitle>
                    <ItemDescription size="caption">
                      {t("phoneLine", { configurator: lineName.get(p.configuratorId) ?? "", number: p.number })}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Icon name="chevron-right" />
                  </ItemActions>
                </Item>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
