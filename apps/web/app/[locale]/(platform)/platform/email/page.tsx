import { isProductionDeployment, readEnv } from "@cpq-platform/config";
import { emailEvent } from "@cpq-platform/email";
import { type EmailLogRow, emailLogService } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getFormatter, getTranslations } from "next-intl/server";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";

const tone = {
  sent: "neutral",
  delivered: "success",
  opened: "info",
  delayed: "warning",
  bounced: "destructive",
  failed: "destructive",
} as const;

/** Board P12: the emails that left, for whom and how they went; never what they said. */
export default async function PlatformEmailPage() {
  const ctx = await getPlatformContext();
  const db = getDb();
  const env = readEnv();
  const [t, format] = await Promise.all([getTranslations("PlatformEmail"), getFormatter()]);
  await emailLogService.refresh(db, ctx, (id) => emailEvent(env, id));
  const rows = await emailLogService.list(db, ctx);
  // Outside production every email is redirected: said as soon as one was, or the address is there for the next.
  const redirect = !isProductionDeployment(env) && (!!env.EMAIL_DEV_REDIRECT_TO || rows.some((r) => r.redirected));

  const today = new Date().toDateString();
  const when = (d: Date) =>
    format.dateTime(d, {
      ...(d.toDateString() === today ? {} : { day: "numeric", month: "short" }),
      hour: "2-digit",
      minute: "2-digit",
    });
  const template = (r: EmailLogRow) => (t.has(`templates.${r.template}`) ? t(`templates.${r.template}`) : r.template);
  const status = (r: EmailLogRow) => <Badge variant={tone[r.status]}>{t(`status.${r.status}`)}</Badge>;

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader
        className="max-md:hidden"
        title={t("title")}
        description={t("description")}
        actions={
          <Button variant="outline" aria-disabled title={t("soon")}>
            <Icon name="eye" />
            {t("preview")}
          </Button>
        }
      />
      {redirect ? (
        <Alert variant="warning" appearance="soft-tone">
          <Icon name="triangle-alert" />
          <AlertTitle>
            <span className="max-md:hidden">{t("redirectTitle")}</span>
            <span className="md:hidden">{t("redirectShort")}</span>
          </AlertTitle>
          <AlertDescription>
            <span className="max-md:hidden">
              {t.rich("redirectText", { code: (words) => <code className="font-mono">{words}</code> })}
            </span>
            <span className="md:hidden">{t("redirectTextShort")}</span>
          </AlertDescription>
        </Alert>
      ) : null}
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
                <Card padding="row">
                  <span className="flex items-center gap-2.5">
                    <span className="grid min-w-0 flex-1">
                      <span className="truncate font-label">{template(r)}</span>
                      <small className="truncate text-caption text-muted-foreground">
                        {t("for", { at: when(r.at), email: r.recipient })}
                      </small>
                    </span>
                    {status(r)}
                  </span>
                </Card>
              </li>
            ))}
          </ul>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("columns.at")}</TableHead>
                  <TableHead>{t("columns.template")}</TableHead>
                  <TableHead>{t("columns.recipient")}</TableHead>
                  <TableHead>{t("columns.deliveredTo")}</TableHead>
                  <TableHead>{t("columns.status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell mono>{when(r.at)}</TableCell>
                    <TableCell>{template(r)}</TableCell>
                    <TableCell mono="sm">{r.recipient}</TableCell>
                    <TableCell mono="sm">{r.redirected ? t("developer") : r.recipient}</TableCell>
                    <TableCell>{status(r)}</TableCell>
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
