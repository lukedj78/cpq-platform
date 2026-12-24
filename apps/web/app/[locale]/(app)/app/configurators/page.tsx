import { can, configuratorService, modelService, organizationPackService } from "@cpq-platform/services";
import { Avatar } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { ago } from "@/lib/time";
import { NewProductButton } from "../products/_components/new-product";
import { ConfiguratorMenu } from "./_components/configurator-menu";
import { NewConfiguratorButton } from "./_components/new-configurator";

/** Wireframe D43: the tenant's product lines, each with its Industry Pack and its products. */
export default async function ConfiguratorsPage() {
  const ctx = await getServiceContext();
  const [t, locale] = await Promise.all([getTranslations("Configurators"), getLocale()]);
  const [list, packs, sectors, names] = await Promise.all([
    configuratorService.list(getDb(), ctx),
    modelService.listPacks(getDb(), ctx),
    configuratorService.sectors(getDb(), ctx),
    organizationPackService.names(getDb(), ctx),
  ]);
  const editor = can(ctx, "model:edit");
  // What each holds, for its ⋯ (D47): only who may archive or delete one needs it.
  const contents = editor ? await Promise.all(list.map((c) => configuratorService.contents(getDb(), ctx, c.id))) : [];
  const menu = (c: (typeof list)[number], i: number, size?: "icon-sm") => {
    const held = contents[i];
    return held ? <ConfiguratorMenu id={c.id} name={c.name} contents={held} size={size} /> : null;
  };
  const options = list.map(({ id, name, sector }) => ({ id, name, sector }));
  // A pack this tenant can no longer use still names the configurators made from it.
  const sectorName = (s: string | null) => {
    if (!s) return t("noSector");
    const key = `sectors.${s}` as "sectors.serramenti";
    return names.get(s) ?? (t.has(key) ? t(key) : s);
  };
  const publishedLine = (c: (typeof list)[number]) =>
    t("published", { published: c.products.filter((p) => p.published !== null).length, total: c.products.length });

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader
        className="max-md:hidden"
        title={t("title")}
        description={t("description")}
        actions={
          <>
            <Button variant="ghost" render={<Link href="/app/configurators/archived" />}>
              <Icon name="archive" />
              {t("archived")}
            </Button>
            {editor ? <NewConfiguratorButton sectors={sectors} /> : null}
          </>
        }
      />
      {list.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
          {editor ? <NewConfiguratorButton sectors={sectors} /> : null}
        </Empty>
      ) : (
        <>
          <ul className="flex flex-col gap-3.5 md:hidden">
            {list.map((c, i) => (
              <li key={c.id}>
                <Card padding="item" gap="xs">
                  <span className="flex justify-between gap-2">
                    <span className="font-label">{c.name}</span>
                    <span className="flex items-center gap-1">
                      <Badge variant="neutral">{sectorName(c.sector)}</Badge>
                      {menu(c, i, "icon-sm")}
                    </span>
                  </span>
                  <span className="text-caption text-muted-foreground">
                    {t("products", { count: c.products.length })} · {publishedLine(c)}
                  </span>
                </Card>
              </li>
            ))}
          </ul>
          <ul className="grid grid-cols-2 items-start gap-4 max-lg:grid-cols-1 max-md:hidden">
            {list.map((c, i) => (
              <li key={c.id}>
                <Card padding="lg" gap="md">
                  <Item size="sm" flush nowrap>
                    <Avatar size="lg" shape="square" tone="muted" aria-hidden="true">
                      <Icon name="dashboard-square" />
                    </Avatar>
                    <ItemContent gap={0}>
                      <ItemTitle size="lg">{c.name}</ItemTitle>
                      <ItemDescription size="label">
                        {t("updated", { line: publishedLine(c), when: ago(c.updatedAt, locale) })}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Badge variant="neutral">
                        <Icon name="package" />
                        {sectorName(c.sector)}
                      </Badge>
                      {menu(c, i)}
                    </ItemActions>
                  </Item>
                  {c.products.length > 0 ? (
                    <ItemGroup>
                      {c.products.map((p) => (
                        <Item key={p.id} size="line" render={<Link href={`/app/products/${p.id}`} />}>
                          <Icon name="package" />
                          <ItemContent>
                            <span>{p.name}</span>
                          </ItemContent>
                          <span className="font-mono text-caption text-muted-foreground">
                            {p.published === null ? "—" : t("version", { number: p.published })}
                          </span>
                        </Item>
                      ))}
                    </ItemGroup>
                  ) : null}
                  <span className="flex gap-2">
                    <Button variant="outline" render={<Link href={`/app/products?view=${c.id}`} />}>
                      <Icon name="chevron-right" />
                      {t("openProducts")}
                    </Button>
                    {editor ? (
                      <NewProductButton configurators={options} packs={packs} initial={c.id} variant="ghost" />
                    ) : null}
                  </span>
                </Card>
              </li>
            ))}
          </ul>
          {editor ? (
            <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
              <NewConfiguratorButton sectors={sectors} size="bar" />
            </div>
          ) : null}
        </>
      )}
    </main>
  );
}
