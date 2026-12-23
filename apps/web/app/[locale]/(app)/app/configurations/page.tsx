import { can, configurationService } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getLocale, getTranslations } from "next-intl/server";
import { ListToolbar } from "@/components/app/list-toolbar";
import { OpenByCode } from "@/components/configure/open-by-code";
import { RowActions } from "@/components/row-actions";
import { Link } from "@/i18n/navigation";
import { formatMinor } from "@/lib/model/money";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { since } from "@/lib/time";

type Row = Awaited<ReturnType<typeof configurationService.list>>[number];
type View = "all" | "valid" | "incomplete" | "widget";
type T = Awaited<ReturnType<typeof getTranslations<"Configurations">>>;

const isValid = (r: Row) => r.status === "valid" || r.status === "validWithWarnings";
const inView = (r: Row, view: View) =>
  view === "all"
    ? true
    : view === "valid"
      ? isValid(r)
      : view === "incomplete"
        ? r.status === "incomplete"
        : r.source === "widget";

/** Where a configuration stands: on an older version, quoted, or its engine verdict. */
function StatusBadge({ r, t }: { r: Row; t: T }) {
  if (r.stale) return <Badge variant="neutral">{t("stale", { number: r.versionNumber })}</Badge>;
  if (r.quoted) return <Badge variant="info">{t("quoted")}</Badge>;
  if (isValid(r)) return <Badge variant="success">{t("valid")}</Badge>;
  if (r.status === "incomplete") return <Badge variant="warning">{t("incomplete")}</Badge>;
  return <Badge variant="destructive">{t("invalid")}</Badge>;
}

/** Wireframe G1: every saved configuration, newest first; the code reopens it as it was. */
export default async function ConfigurationsPage({ searchParams }: PageProps<"/[locale]/app/configurations">) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const views: View[] = ["all", "valid", "incomplete", "widget"];
  const view = (views as string[]).includes(one(params.view)) ? (one(params.view) as View) : "all";
  const query = one(params.q).trim().toLowerCase();

  const ctx = await getServiceContext();
  const sells = can(ctx, "quote:create");
  const [t, locale] = await Promise.all([getTranslations("Configurations"), getLocale()]);
  const [all, nets] = await found(
    Promise.all([configurationService.list(getDb(), ctx), configurationService.nets(getDb(), ctx)]),
  );
  const rows = all
    .filter((r) => inView(r, view))
    .filter(
      (r) =>
        !query ||
        r.code.toLowerCase().includes(query) ||
        r.name.toLowerCase().includes(query) ||
        r.productName.toLowerCase().includes(query),
    );
  /** Without VAT, as the configurator shows it; a price whose VAT cannot be told apart says it is included. */
  const price = (r: Row) => {
    if (!r.gross || !r.currency) return null;
    const net = nets.get(r.id);
    return net === undefined
      ? t("vatIncluded", { price: formatMinor(r.gross, r.currency, locale) })
      : formatMinor(net, r.currency, locale);
  };
  const origin = (r: Row) =>
    `${r.source === "widget" ? t("fromWidget") : r.author.split(" ")[0] || r.author} · ${since(r.updatedAt, locale)}`;

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader
        className="max-md:hidden"
        title={t("title")}
        description={t("description")}
        actions={
          <>
            <OpenByCode sells={sells} />
            <Button render={<Link href="/app/configure" />}>
              <Icon name="plus" />
              {t("new")}
            </Button>
          </>
        }
      />
      {all.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" render={<Link href="/app/configure" />}>
              {t("new")}
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          <ListToolbar
            search={{ label: t("search"), short: t("searchShort") }}
            query={query}
            viewsLabel={t("views")}
            views={views.map((key) => ({
              value: key,
              label: t(`view.${key}`, { count: all.filter((r) => inView(r, key)).length }),
            }))}
            view={view}
          />
          <ul className="flex flex-col gap-3.5 md:hidden">
            {rows.map((r) => (
              <li key={r.id}>
                <Card padding="item" gap="xs" render={<Link href={`/app/configurations/${r.id}`} />}>
                  <span className="flex items-start justify-between gap-2">
                    <code className="font-mono text-label">{r.code}</code>
                    <StatusBadge r={r} t={t} />
                  </span>
                  <span className="font-label text-body">{r.productName}</span>
                  <span className="flex justify-between gap-2 text-caption text-muted-foreground">
                    <span>{r.name}</span>
                    <span className="font-mono">
                      {nets.has(r.id) ? t("plusVat", { price: price(r) ?? "" }) : (price(r) ?? t("noPrice"))}
                    </span>
                  </span>
                </Card>
              </li>
            ))}
          </ul>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("code")}</TableHead>
                  <TableHead>{t("product")}</TableHead>
                  <TableHead>{t("customer")}</TableHead>
                  <TableHead>{t("status")}</TableHead>
                  <TableHead numeric>{t("net")}</TableHead>
                  <TableHead>{t("origin")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id} linked>
                    <TableCell mono>
                      <Link href={`/app/configurations/${r.id}`} className="text-foreground hover:underline">
                        {r.code}
                      </Link>
                    </TableCell>
                    <TableCell>{r.productName}</TableCell>
                    <TableCell>{r.name}</TableCell>
                    <TableCell>
                      <StatusBadge r={r} t={t} />
                    </TableCell>
                    <TableCell numeric mono={r.gross !== null}>
                      {price(r) ?? "—"}
                    </TableCell>
                    <TableCell>
                      <span className="text-muted-foreground">{origin(r)}</span>
                    </TableCell>
                    <TableCell>
                      <RowActions
                        label={t("moreActions", { code: r.code })}
                        actions={[{ href: `/app/configurations/${r.id}`, label: t("openRow"), icon: "external-link" }]}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
            <OpenByCode sells={sells} size="bar" short />
            <Button size="bar" render={<Link href="/app/configure" />}>
              <Icon name="plus" />
              {t("newShort")}
            </Button>
          </div>
        </>
      )}
    </main>
  );
}
