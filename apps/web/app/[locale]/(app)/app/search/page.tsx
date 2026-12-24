import { searchService } from "@cpq-platform/services";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { Link } from "@/i18n/navigation";
import { type HitKind, hitKinds, hitsOf } from "@/lib/search-hits";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { SearchField, SearchViews } from "./_components/search-field";

/** Board C24: everything a search finds, by kind. */
export default async function SearchPage({ searchParams }: PageProps<"/[locale]/app/search">) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const query = one(params.q).trim();
  const view = hitKinds.find((k) => k === one(params.view)) ?? "all";
  const ctx = await getServiceContext();
  const [t, locale, found] = await Promise.all([
    getTranslations("Search"),
    getLocale(),
    searchService.search(getDb(), ctx, query),
  ]);
  const hits = hitsOf(found, {
    version: (number) => t("version", { number }),
    draft: (number) => t("draft", { number }),
    widget: t("widget"),
    locale,
  });
  const of = (kind: HitKind) => hits.filter((h) => h.kind === kind);
  const groups = hitKinds.map((kind) => ({ kind, hits: of(kind) })).filter((g) => g.hits.length);
  const inView = groups.filter((g) => view === "all" || g.kind === view);
  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <FramePage crumb={t("crumb")} title={t("crumb")} back="/app" />
      <PageHeader className="max-md:hidden" title={t("title")} />
      <SearchField label={t("placeholder")} query={query} />
      {hits.length ? (
        <SearchViews
          label={t("views")}
          view={view}
          views={[
            { value: "all", label: t("all", { count: hits.length }) },
            ...groups.map((g) => ({ value: g.kind, label: `${t(`group.${g.kind}`)} ${g.hits.length}` })),
          ]}
        />
      ) : null}
      {hits.length ? (
        <>
          {inView.map((g) => (
            <Card key={g.kind} size="board" className="max-md:hidden">
              <CardHeader>
                <CardTitle render={(props) => <h2 {...props} />}>{t(`group.${g.kind}`)}</CardTitle>
              </CardHeader>
              {/* The heading's line ends on half a pixel: this puts the rows back on a whole one. */}
              <CardContent className="-mt-[0.5px] mb-[0.5px]">
                <ItemGroup gap={14}>
                  {g.hits.map((h) => (
                    <Item key={h.id} size="result" render={<Link href={h.href} />}>
                      <ItemContent>
                        <ItemTitle>{h.title}</ItemTitle>
                      </ItemContent>
                      <ItemDescription>{h.detail}</ItemDescription>
                    </Item>
                  ))}
                </ItemGroup>
              </CardContent>
            </Card>
          ))}
          <ItemGroup gap={14} className="md:hidden">
            {inView
              .flatMap((g) => g.hits)
              .map((h) => (
                <Item key={h.id} variant="card" size="hit" render={<Link href={h.href} />}>
                  <ItemContent>
                    <ItemTitle>{h.title}</ItemTitle>
                    <ItemDescription>{t(`kind.${h.kind}`)}</ItemDescription>
                  </ItemContent>
                </Item>
              ))}
          </ItemGroup>
        </>
      ) : (
        <Card>
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Icon name="search" />
              </EmptyMedia>
              <EmptyTitle render={(props) => <h2 {...props} />}>
                {query ? t("emptyTitle", { query }) : t("startTitle")}
              </EmptyTitle>
              <EmptyDescription>{query ? t("emptyText") : t("startText")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </Card>
      )}
    </main>
  );
}
