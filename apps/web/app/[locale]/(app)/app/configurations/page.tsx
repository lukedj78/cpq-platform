import { configurationService } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent } from "@cpq-platform/ui/components/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatMinor } from "@/lib/model/money";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

/** Wireframe G1: the configurations of the organization, newest first. */
export default async function ConfigurationsPage() {
  const ctx = await getServiceContext();
  const t = await getTranslations("Configurations");
  const st = await getTranslations("Studio");
  const format = await getFormatter();
  const locale = await getLocale();
  const rows = await configurationService.list(getDb(), ctx);
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-medium">{t("title")}</h1>
          <p className="text-muted-foreground">{t("description")}</p>
        </div>
        <Button nativeButton={false} render={<Link href="/app/configure" />}>
          {t("new")}
        </Button>
      </header>
      {rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" nativeButton={false} render={<Link href="/app/configure" />}>
              {t("new")}
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <Card>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("code")}</TableHead>
                  <TableHead>{t("name")}</TableHead>
                  <TableHead>{t("product")}</TableHead>
                  <TableHead>{t("status")}</TableHead>
                  <TableHead className="text-right">{t("gross")}</TableHead>
                  <TableHead>{t("updated")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <code className="font-mono text-sm">{r.code}</code>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/app/configurations/${r.id}`}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {r.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <span className="text-muted-foreground">
                        {r.productName} · v{r.versionNumber}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          r.status === "invalid" ? "destructive" : r.status === "incomplete" ? "outline" : "secondary"
                        }
                      >
                        {st(`statuses.${r.status as "valid"}`)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="font-mono tabular-nums">
                        {r.gross && r.currency ? formatMinor(r.gross, r.currency, locale) : "—"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="text-muted-foreground">{format.relativeTime(r.updatedAt)}</span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
