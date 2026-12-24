import { modelService, type ProductSummary } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { shortName } from "@/lib/short-name";
import { sinceDay } from "@/lib/time";

type Review = ProductSummary & { draft: NonNullable<ProductSummary["draft"]> };

const waiting = (p: ProductSummary): p is Review => p.draft?.status === "in_review";

/** Wireframe K5: the drafts waiting for someone's approval, the longest waiting first; each opens where it is approved. */
export default async function ReviewsPage() {
  const ctx = await getServiceContext();
  const [t, locale, products] = await Promise.all([
    getTranslations("Reviews"),
    getLocale(),
    modelService.listProductSummaries(getDb(), ctx),
  ]);
  const rows = products
    .filter(waiting)
    .sort((a, b) => a.updatedAt.getTime() - b.updatedAt.getTime())
    .map((p) => {
      const { draft, tests } = p;
      const name = draft.requestedBy ? shortName(draft.requestedBy) : "—";
      const allEve = draft.changes > 0 && draft.eveChanges === draft.changes;
      return {
        id: p.id,
        code: productCode(p.key),
        href: `/app/products/${p.id}/versions`,
        change: t("change", { number: draft.number, version: (p.published ?? 0) + 1 }),
        author: allEve ? t("withEve", { name }) : name,
        content: [
          t(allEve ? "proposals" : "changes", { count: draft.changes }),
          tests.total > 0 ? t("tests", tests) : null,
        ]
          .filter(Boolean)
          .join(" · "),
        failing: tests.passed < tests.total,
        sent: sinceDay(p.updatedAt, locale),
      };
    });

  // The one to do next: the longest waiting whose tests pass, or the longest waiting.
  const next = (rows.find((r) => !r.failing) ?? rows[0])?.id;

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader className="max-md:hidden" title={t("title")} description={t("description")} />
      {rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <ul className="flex flex-col gap-3.5 md:hidden">
            {rows.map((r) => (
              <li key={r.id}>
                <Card padding="row" gap="md" className="flex-row items-center justify-between">
                  <span className="grid min-w-0">
                    <span className="font-label">
                      {r.code} · {r.change}
                    </span>
                    <span className="text-caption text-muted-foreground">
                      {r.author} · {r.sent}
                    </span>
                  </span>
                  <Button
                    variant="outline"
                    aria-label={t("reviewOf", { code: r.code })}
                    render={<Link href={r.href} />}
                  >
                    {t("review")}
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("columns.product")}</TableHead>
                  <TableHead>{t("columns.change")}</TableHead>
                  <TableHead>{t("columns.author")}</TableHead>
                  <TableHead>{t("columns.content")}</TableHead>
                  <TableHead>{t("columns.sent")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("columns.actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <span className="font-label">{r.code}</span>
                    </TableCell>
                    <TableCell mono>{r.change}</TableCell>
                    <TableCell>{r.author}</TableCell>
                    <TableCell>
                      {r.content} {r.failing ? <Badge variant="destructive">{t("testsFailing")}</Badge> : null}
                    </TableCell>
                    <TableCell>{r.sent}</TableCell>
                    <TableCell>
                      <Button
                        variant={r.id === next ? "default" : "outline"}
                        aria-label={t("reviewOf", { code: r.code })}
                        render={<Link href={r.href} />}
                      >
                        {t("review")}
                      </Button>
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
