import { modelService, priceListService } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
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
import { Link } from "@/i18n/navigation";
import { appliedTo, statusVariant, validity } from "@/lib/price-list";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { NewPriceListButton } from "./_components/new-price-list";

/** Board D30: the organization's price lists, what they apply and where they stand. */
export default async function PriceListsPage() {
  const ctx = await getServiceContext();
  const [t, locale] = await Promise.all([getTranslations("PriceLists"), getLocale()]);
  const today = new Date().toISOString().slice(0, 10);
  const db = getDb();
  const [lists, products] = await Promise.all([
    priceListService.list(db, ctx, today),
    modelService.listProductSummaries(db, ctx).catch(() => []),
  ]);
  // What applies first, then what applied, then what is still being written; by name within each.
  const rank = { active: 0, expired: 1, draft: 2 } as const;
  const rows = [...lists].sort((a, b) => rank[a.status] - rank[b.status] || a.name.localeCompare(b.name, locale));
  // Every list prices every published product: its terms sit on the product's own price (ADR 0020).
  const priced = products.filter((p) => p.published !== null).length;
  const canEdit = ctx.role !== "sales";
  const tt = t as unknown as (key: string, values?: Record<string, string | number>) => string;
  const newButton = canEdit ? <NewPriceListButton names={rows.map((r) => r.name)} /> : null;

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader className="max-md:hidden" title={t("title")} description={t("description")} actions={newButton} />
      {rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon name="receipt" />
            </EmptyMedia>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
          {newButton ? <EmptyContent>{newButton}</EmptyContent> : null}
        </Empty>
      ) : (
        <>
          <ul className="m-0 flex list-none flex-col gap-3.5 p-0 md:hidden">
            {rows.map((r) => (
              <li key={r.id}>
                <Card padding="row" render={<Link href={`/app/price-lists/${r.id}`} />}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="grid">
                      <span className="font-label text-body">{r.name}</span>
                      <small className="text-caption text-muted-foreground">
                        {r.currency} · {validity(r, locale, tt)}
                      </small>
                    </span>
                    <Badge variant={statusVariant[r.status]}>{t(`status.${r.status}`)}</Badge>
                  </span>
                </Card>
              </li>
            ))}
          </ul>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("name")}</TableHead>
                  <TableHead>{t("currency")}</TableHead>
                  <TableHead>{t("validity")}</TableHead>
                  <TableHead>{t("products")}</TableHead>
                  <TableHead>{t("appliedTo")}</TableHead>
                  <TableHead>{t("state")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id} linked>
                    <TableCell>
                      <Link href={`/app/price-lists/${r.id}`} className="font-label text-foreground hover:underline">
                        {r.name}
                      </Link>
                    </TableCell>
                    <TableCell mono>{r.currency}</TableCell>
                    <TableCell>{validity(r, locale, tt)}</TableCell>
                    <TableCell>{t("productsCount", { count: priced })}</TableCell>
                    <TableCell>{appliedTo(r, locale, tt)}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant[r.status]}>{t(`status.${r.status}`)}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </main>
  );
}
