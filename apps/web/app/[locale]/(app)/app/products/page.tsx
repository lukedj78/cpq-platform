import { can, configuratorService, modelService, type ProductSummary } from "@cpq-platform/services";
import { Avatar } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getLocale, getTranslations } from "next-intl/server";
import { RowActions } from "@/components/row-actions";
import { Link } from "@/i18n/navigation";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { ago } from "@/lib/time";
import { type CatalogSort, CatalogToolbar } from "./_components/catalog-toolbar";
import { NewProductButton } from "./_components/new-product";

type T = Awaited<ReturnType<typeof getTranslations<"Products">>>;

function VersionBadge({ p, t }: { p: ProductSummary; t: T }) {
  return p.published ? (
    <Badge variant="success">{t("published", { n: p.published })}</Badge>
  ) : (
    <Badge variant="neutral">{t("neverPublished")}</Badge>
  );
}

function DraftBadge({ p, t }: { p: ProductSummary; t: T }) {
  if (p.draft === null) return <span className="text-muted-foreground">{t("noDraft")}</span>;
  if (p.draft.status === "in_review")
    return <Badge variant="info">{t("draftInReview", { number: p.draft.number })}</Badge>;
  if (p.draft.byEve)
    return (
      <Badge variant="ai">
        <Icon name="sparkles" />
        {t("draftByEve", { number: p.draft.number })}
      </Badge>
    );
  // What came with the template is not a change: they are counted from the first published version.
  if (p.published === null) return <Badge variant="warning">{t("draftNew", { number: p.draft.number })}</Badge>;
  return <Badge variant="warning">{t("draftChanges", { count: p.draft.changes, number: p.draft.number })}</Badge>;
}

/** Passed over run; in the danger colour when one fails. */
function Tests({ p }: { p: ProductSummary }) {
  if (p.tests.total === 0) return <span className="font-mono">0</span>;
  return (
    <span className={p.tests.passed < p.tests.total ? "font-mono text-destructive" : "font-mono"}>
      {p.tests.passed}/{p.tests.total}
    </span>
  );
}

/** Wireframe D1: the catalogue, each product with its published version, open draft, tests and last change. */
export default async function ProductsPage({ searchParams }: PageProps<"/[locale]/app/products">) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const sort: CatalogSort = one(params.sort) === "name" ? "name" : "recent";
  const query = one(params.q).trim().toLowerCase();

  const ctx = await getServiceContext();
  const [t, locale] = await Promise.all([getTranslations("Products"), getLocale()]);
  const [all, lines, packs] = await Promise.all([
    modelService.listProductSummaries(getDb(), ctx),
    configuratorService.list(getDb(), ctx),
    modelService.listPacks(getDb(), ctx),
  ]);
  const configurators = lines.map(({ id, name, sector }) => ({ id, name, sector }));
  // "all", or the configurator whose products to show (a stale id shows them all).
  const view = lines.some((c) => c.id === one(params.view)) ? one(params.view) : "all";
  const lineName = new Map(lines.map((c) => [c.id, c.name]));
  const counts = lines.map((c) => ({
    id: c.id,
    name: c.name,
    count: all.filter((p) => p.configuratorId === c.id).length,
  }));
  const rows = all
    .filter((p) => view === "all" || p.configuratorId === view)
    .filter(
      (p) =>
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.key.includes(query) ||
        productCode(p.key).toLowerCase().includes(query),
    )
    .sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name, locale) : 0));

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader
        className="max-md:hidden"
        title={t("title")}
        description={t("description")}
        actions={
          can(ctx, "model:edit") ? (
            <>
              <Button variant="ghost" render={<Link href="/app/products/archived" />}>
                <Icon name="archive" />
                {t("archived")}
              </Button>
              <Button variant="ai" aria-disabled title={t("soon")}>
                <Icon name="sparkles" />
                {t("describeToEve")}
              </Button>
              <NewProductButton configurators={configurators} packs={packs} />
            </>
          ) : null
        }
      />
      {all.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <CatalogToolbar total={all.length} configurators={counts} filter={view} sort={sort} query={query} />
          <ul className="flex flex-col gap-3.5 md:hidden">
            {rows.map((p) => (
              <li key={p.id}>
                <Card padding="item" gap="sm" render={<Link href={`/app/products/${p.id}`} />}>
                  <span className="flex justify-between gap-2">
                    <span className="font-label">{p.name}</span>
                    <code className="font-mono text-caption text-muted-foreground">{productCode(p.key)}</code>
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    <VersionBadge p={p} t={t} />
                    <DraftBadge p={p} t={t} />
                  </span>
                  <span className="text-caption text-muted-foreground">
                    {t("testsLine")} <Tests p={p} /> · {ago(p.updatedAt, locale)}
                  </span>
                </Card>
              </li>
            ))}
          </ul>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("columns.product")}</TableHead>
                  <TableHead>{t("columns.configurator")}</TableHead>
                  <TableHead>{t("columns.version")}</TableHead>
                  <TableHead>{t("columns.draft")}</TableHead>
                  <TableHead>{t("columns.tests")}</TableHead>
                  <TableHead>{t("columns.updated")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("columns.actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p) => (
                  <TableRow key={p.id} linked>
                    <TableCell>
                      <span className="flex items-center gap-3">
                        <Avatar size="tile" shape="square" tone="muted" aria-hidden="true">
                          <Icon name="package" />
                        </Avatar>
                        <span className="grid">
                          <Link href={`/app/products/${p.id}`} className="font-label text-foreground hover:underline">
                            {p.name}
                          </Link>
                          <code className="font-mono text-caption text-muted-foreground">{productCode(p.key)}</code>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell>{lineName.get(p.configuratorId)}</TableCell>
                    <TableCell>
                      <VersionBadge p={p} t={t} />
                    </TableCell>
                    <TableCell>
                      <DraftBadge p={p} t={t} />
                    </TableCell>
                    <TableCell mono>
                      <Tests p={p} />
                    </TableCell>
                    <TableCell>{ago(p.updatedAt, locale)}</TableCell>
                    <TableCell>
                      <RowActions
                        label={t("moreActions", { name: p.name })}
                        actions={[
                          { href: `/app/products/${p.id}`, label: t("actions.open"), icon: "pencil" },
                          ...(p.published === null
                            ? []
                            : [
                                {
                                  href: `/app/configure/${p.id}`,
                                  label: t("actions.configure"),
                                  icon: "play",
                                } as const,
                              ]),
                        ]}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
      {can(ctx, "model:edit") ? (
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
          <Button variant="ai" size="bar" aria-disabled title={t("soon")}>
            <Icon name="sparkles" />
            {t("describeToEveShort")}
          </Button>
          <NewProductButton configurators={configurators} packs={packs} size="bar" short />
        </div>
      ) : null}
    </main>
  );
}
