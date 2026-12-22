import { can, customerService, priceListService, type QuoteRow, quoteService } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { Link } from "@/i18n/navigation";
import { formatMinor } from "@/lib/model/money";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { EditCustomerButton } from "../_components/customer-dialog";

const variant = {
  draft: "neutral",
  sent: "info",
  accepted: "success",
  declined: "destructive",
  expired: "destructive",
} as const;

/**
 * Board G7: who the customer is, the price list the engine applies to them, and the quotes issued to them. Their
 * configurations and activity come with the configurator's customer (next step); the tabs keep their place.
 */
export default async function CustomerPage({ params }: PageProps<"/[locale]/app/customers/[id]">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const [t, tq, locale] = await Promise.all([getTranslations("Customers"), getTranslations("Quotes"), getLocale()]);
  const db = getDb();
  const c = await found(customerService.get(db, ctx, id));
  const lists = await priceListService.published(db, ctx).catch(() => []);
  const list = lists.find((l) => l.id === c.priceListId);
  const quotes: QuoteRow[] = (await quoteService.list(db, ctx).catch(() => [])).filter((q) => q.customerId === id);
  const canEdit = can(ctx, "quote:create");
  const kind = c.kind === "person" ? t("kind.person") : c.sector || t("kind.company");
  const address = [c.address, c.city].filter(Boolean).join(", ");
  const none = <span className="text-muted-foreground">—</span>;

  const table = quotes.length ? (
    <>
      <ul className="m-0 flex list-none flex-col gap-3.5 p-0 md:hidden">
        {quotes.map((q) => (
          <li key={q.id}>
            <Card padding="item" gap="xs" render={<Link href={`/app/quotes/${q.id}`} />}>
              <span className="flex items-center justify-between gap-2">
                <span className="grid">
                  <span className="font-label text-body">{q.code}</span>
                  <small className="text-caption text-muted-foreground">
                    {tq("positionsCount", { count: q.positions })}
                  </small>
                </span>
                <Badge variant={variant[q.status]}>{tq(`state.${q.status}`)}</Badge>
              </span>
            </Card>
          </li>
        ))}
      </ul>
      <div className="max-md:hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tq("code")}</TableHead>
              <TableHead>{tq("status")}</TableHead>
              <TableHead numeric>{tq("gross")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {quotes.map((q) => (
              <TableRow key={q.id} linked>
                <TableCell mono>
                  <Link href={`/app/quotes/${q.id}`} className="text-foreground hover:underline">
                    {q.code}
                  </Link>
                </TableCell>
                <TableCell>
                  <Badge variant={variant[q.status]}>{tq(`state.${q.status}`)}</Badge>
                </TableCell>
                <TableCell numeric mono>
                  {formatMinor(q.gross, q.currency, locale)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  ) : (
    <p className="m-0 text-label text-muted-foreground">{t("noQuotes")}</p>
  );

  return (
    <>
      <FramePage crumb={c.name} title={c.name} back="/app/customers" />
      <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
        <PageHeader
          className="max-md:hidden"
          eyebrow={t("eyebrow", { kind: kind.toLowerCase() })}
          title={c.name}
          actions={
            <>
              {canEdit ? <EditCustomerButton customer={c} lists={lists} /> : null}
              {canEdit ? (
                <Button render={<Link href={`/app/configure?customer=${id}`} />}>
                  <Icon name="plus" />
                  {tq("new")}
                </Button>
              ) : null}
            </>
          }
        />
        <Tabs defaultValue="overview" phone="tight">
          <TabsList variant="page" phone="pills">
            <TabsTrigger value="overview">{t("tabs.overview")}</TabsTrigger>
            <TabsTrigger value="quotes">{t("tabs.quotes")}</TabsTrigger>
            <TabsTrigger value="configurations" disabled>
              {t("tabs.configurations")}
            </TabsTrigger>
            <TabsTrigger value="activity" disabled className="max-md:hidden">
              {t("tabs.activity")}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="overview">
            <div className="flex flex-col gap-6 max-md:gap-3.5">
              <div className="grid grid-cols-2 items-start gap-5 max-md:grid-cols-1 max-md:gap-3.5">
                <Card size="board">
                  <CardHeader>
                    <CardTitle>{t("registry")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <DescriptionList>
                      {c.kind === "company" ? (
                        <DescriptionItem
                          term={
                            <>
                              <span className="max-md:hidden">{t("vatNumber")}</span>
                              <span className="md:hidden">{t("vatShort")}</span>
                            </>
                          }
                        >
                          {c.vatNumber ?? none}
                        </DescriptionItem>
                      ) : (
                        <DescriptionItem term={t("taxCode")}>{c.taxCode ?? none}</DescriptionItem>
                      )}
                      <DescriptionItem term={t("email")} mono={false} className="max-md:hidden">
                        {c.email ?? none}
                      </DescriptionItem>
                      <DescriptionItem term={t("phone")}>{c.phone ?? none}</DescriptionItem>
                      <DescriptionItem term={t("address")} mono={false} className="max-md:hidden">
                        {address || none}
                      </DescriptionItem>
                    </DescriptionList>
                  </CardContent>
                </Card>
                <Card size="board">
                  <CardHeader>
                    <CardTitle>
                      <>
                        <span className="max-md:hidden">{t("appliedList")}</span>
                        <span className="md:hidden">{t("priceList")}</span>
                      </>
                    </CardTitle>
                  </CardHeader>
                  <CardContent gap="board" className="flex flex-col">
                    <DescriptionList>
                      <DescriptionItem term={t("priceList")} mono={false}>
                        {list?.name ?? t("baseList")}
                      </DescriptionItem>
                    </DescriptionList>
                    <p className="m-0 text-caption text-muted-foreground max-md:hidden">{t("appliedListHint")}</p>
                  </CardContent>
                </Card>
              </div>
              {table}
            </div>
          </TabsContent>
          <TabsContent value="quotes">{table}</TabsContent>
        </Tabs>
        {canEdit ? (
          <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
            <Button size="bar" render={<Link href={`/app/configure?customer=${id}`} />}>
              <Icon name="plus" />
              {tq("new")}
            </Button>
          </div>
        ) : null}
      </main>
    </>
  );
}
