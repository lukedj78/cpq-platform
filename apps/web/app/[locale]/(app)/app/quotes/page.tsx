import { quoteService } from "@cpq-platform/services";
import { Card, CardContent } from "@cpq-platform/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatMinor } from "@/lib/model/money";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

/** Wireframe G5: the quotes of the organization, newest first. */
export default async function QuotesPage() {
  const ctx = await getServiceContext();
  const t = await getTranslations("Quotes");
  const locale = await getLocale();
  const rows = await quoteService.list(getDb(), ctx);
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-medium">{t("title")}</h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </header>
      {rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("code")}</TableHead>
                  <TableHead>{t("titleColumn")}</TableHead>
                  <TableHead>{t("product")}</TableHead>
                  <TableHead>{t("configuration")}</TableHead>
                  <TableHead>{t("priceDate")}</TableHead>
                  <TableHead className="text-right">{t("gross")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <Link
                        href={`/app/quotes/${r.id}`}
                        className="font-mono text-sm underline-offset-4 hover:underline"
                      >
                        {r.code}
                      </Link>
                    </TableCell>
                    <TableCell>{r.title}</TableCell>
                    <TableCell>
                      <span className="text-muted-foreground">{r.productName}</span>
                    </TableCell>
                    <TableCell>
                      <code className="font-mono text-sm text-muted-foreground">{r.configurationCode}</code>
                    </TableCell>
                    <TableCell>
                      <span className="text-muted-foreground">{r.priceDate}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="font-mono tabular-nums">{formatMinor(r.gross, r.currency, locale)}</span>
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
