import { dataTableService, modelService } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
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
import { columnsLine } from "@/lib/data-table";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { since } from "@/lib/time";
import { NewDataTableButton } from "./_components/new-table";

/** Board D18: the organization's data tables, what they hold and where they came from. */
export default async function DataTablesPage() {
  const ctx = await getServiceContext();
  const [t, locale] = await Promise.all([getTranslations("DataTables"), getLocale()]);
  const db = getDb();
  const [all, packs] = await Promise.all([
    dataTableService.list(db, ctx),
    modelService.listPacks(db, ctx).catch(() => []),
  ]);
  // The latest changed first, as the board lists them.
  const tables = [...all].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  const packName = new Map(packs.map((p) => [p.sector, p.packName]));
  const origin = (pack: string | null) =>
    pack === null ? t("own") : t("fromPack", { pack: packName.get(pack) ?? pack });
  const canEdit = ctx.role !== "sales";
  const newButton = canEdit ? <NewDataTableButton names={tables.map((r) => r.name)} /> : null;
  const importButton = canEdit ? (
    <Button variant={tables.length ? "outline" : "default"} render={<Link href="/app/tables/import" />}>
      <Icon name="upload" />
      {t("importExcel")}
    </Button>
  ) : null;

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader
        className="max-md:hidden"
        title={t("title")}
        description={t("description")}
        actions={
          <>
            {importButton}
            {newButton}
          </>
        }
      />
      {tables.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon name="database" />
            </EmptyMedia>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
          {canEdit ? (
            <EmptyContent>
              {newButton}
              {importButton}
            </EmptyContent>
          ) : null}
        </Empty>
      ) : (
        <>
          <Card className="md:hidden">
            <CardHeader>
              <CardTitle>{t("tables")}</CardTitle>
            </CardHeader>
            <CardContent>
              <DescriptionList>
                {tables.map((r) => (
                  <DescriptionItem
                    key={r.id}
                    term={
                      <Link href={`/app/tables/${r.id}`} className="hover:underline">
                        {r.name}
                      </Link>
                    }
                  >
                    {t("rows", { count: r.rowCount })}
                  </DescriptionItem>
                ))}
              </DescriptionList>
            </CardContent>
          </Card>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("table")}</TableHead>
                  <TableHead>{t("name")}</TableHead>
                  <TableHead>{t("columns")}</TableHead>
                  <TableHead numeric>{t("rowsHead")}</TableHead>
                  <TableHead>{t("updated")}</TableHead>
                  <TableHead>{t("origin")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tables.map((r) => (
                  <TableRow key={r.id} linked>
                    <TableCell>
                      <Link href={`/app/tables/${r.id}`} className="font-label text-foreground hover:underline">
                        {r.label}
                      </Link>
                    </TableCell>
                    <TableCell mono>{r.name}</TableCell>
                    <TableCell>
                      <small className="text-caption text-muted-foreground">{columnsLine(r.columns)}</small>
                    </TableCell>
                    <TableCell numeric mono>
                      {r.rowCount}
                    </TableCell>
                    <TableCell>{since(r.updatedAt, locale)}</TableCell>
                    <TableCell>
                      <Badge variant="neutral">{origin(r.sourcePack)}</Badge>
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
