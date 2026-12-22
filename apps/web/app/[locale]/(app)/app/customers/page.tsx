import { type CustomerListRow, can, customerService, priceListService } from "@cpq-platform/services";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getLocale, getTranslations } from "next-intl/server";
import { ListToolbar } from "@/components/app/list-toolbar";
import { Link } from "@/i18n/navigation";
import { customerDetail } from "@/lib/customer";
import { initials } from "@/lib/initials";
import { formatMinor } from "@/lib/model/money";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { NewCustomerButton } from "./_components/customer-dialog";

/** The customer's initials, name and a line under it: what and where on a computer, the price list on a phone (G6). */
function Who({ c, detail, avatar = true }: { c: CustomerListRow; detail: string; avatar?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      {avatar ? (
        <Avatar size="brand" tone="person" aria-hidden="true">
          <AvatarFallback>{initials(c.name)}</AvatarFallback>
        </Avatar>
      ) : null}
      <span className="grid leading-tight">
        <span className="font-label text-foreground">{c.name}</span>
        {detail ? <small className="text-caption text-muted-foreground">{detail}</small> : null}
      </span>
    </span>
  );
}

/** Board G6: the organization's customers, by name, with their price list and what was quoted to them. */
export default async function CustomersPage({ searchParams }: PageProps<"/[locale]/app/customers">) {
  const params = await searchParams;
  const q = (Array.isArray(params.q) ? params.q[0] : params.q)?.trim().toLowerCase() ?? "";
  const ctx = await getServiceContext();
  const [t, locale] = await Promise.all([getTranslations("Customers"), getLocale()]);
  const [all, lists] = await Promise.all([
    customerService.list(getDb(), ctx),
    priceListService.published(getDb(), ctx).catch(() => []),
  ]);
  const listOf = (c: CustomerListRow) => lists.find((l) => l.id === c.priceListId)?.name ?? t("baseList");
  const rows = all.filter(
    (c) => !q || [c.name, c.city, c.sector, c.email, c.vatNumber].some((v) => v?.toLowerCase().includes(q)),
  );
  const money = (c: CustomerListRow) => formatMinor(c.quoted, c.currency ?? "EUR", locale);
  const sells = can(ctx, "quote:create");
  const importCsv = (
    <Button variant="outline" aria-disabled title={t("soon")}>
      <Icon name="upload" />
      {t("import")}
    </Button>
  );

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      {all.length === 0 ? (
        <>
          <PageHeader className="max-md:hidden" title={t("title")} />
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Icon name="users" />
              </EmptyMedia>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="flex-row justify-center">
              {importCsv}
              {sells ? <NewCustomerButton lists={lists} /> : null}
            </EmptyContent>
          </Empty>
        </>
      ) : (
        <>
          <PageHeader
            className="max-md:hidden"
            title={t("title")}
            description={t("description")}
            actions={
              <>
                {importCsv}
                {sells ? <NewCustomerButton lists={lists} /> : null}
              </>
            }
          />
          <ListToolbar search={{ label: t("search") }} query={q} views={[]} view="" viewsLabel="" />
          {rows.length === 0 ? <p className="m-0 text-label text-muted-foreground">{t("noRows")}</p> : null}
          <ul className="flex flex-col gap-3.5 md:hidden">
            {rows.map((c) => (
              <li key={c.id}>
                <Card padding="item" render={<Link href={`/app/customers/${c.id}`} />}>
                  <span className="flex items-center justify-between gap-2">
                    <Who c={c} detail={listOf(c)} />
                    <span className="font-mono text-caption text-foreground">{c.quotes}</span>
                  </span>
                </Card>
              </li>
            ))}
          </ul>
          {rows.length ? (
            <div className="max-md:hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("customer")}</TableHead>
                    <TableHead>{t("priceList")}</TableHead>
                    <TableHead numeric>{t("quotes")}</TableHead>
                    <TableHead numeric>{t("quoted")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((c) => (
                    <TableRow key={c.id} linked>
                      <TableCell>
                        <Link href={`/app/customers/${c.id}`} className="text-foreground">
                          <Who c={c} detail={customerDetail(c, t)} />
                        </Link>
                      </TableCell>
                      <TableCell>{listOf(c)}</TableCell>
                      <TableCell numeric mono>
                        {c.quotes}
                      </TableCell>
                      <TableCell numeric mono>
                        {money(c)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : null}
        </>
      )}
      {sells && all.length > 0 ? (
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
          <NewCustomerButton size="bar" lists={lists} />
        </div>
      ) : null}
    </main>
  );
}
