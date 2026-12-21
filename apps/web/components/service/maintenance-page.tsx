import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent } from "@cpq-platform/ui/components/card";
import { Icon } from "@cpq-platform/ui/components/icon";
import { getFormatter, getTranslations } from "next-intl/server";

type Props = {
  productName: string;
  /** When maintenance is expected to end; null when nobody said. */
  until: Date | null;
  timeZone: string;
  statusPageUrl: string;
  supportEmail: string;
};

/**
 * Board Z5: what a tenant sees in place of the app while the platform is in maintenance (board P26). Operators still
 * get in. The widget on the customer's site keeps collecting quote requests.
 */
export async function MaintenancePage({ productName, until, timeZone, statusPageUrl, supportEmail }: Props) {
  const t = await getTranslations("Maintenance");
  const format = await getFormatter();
  const time = until ? format.dateTime(until, { hour: "2-digit", minute: "2-digit", timeZone }) : null;
  const status = statusPageUrl ? (
    <Button render={<a href={statusPageUrl} />} className="max-md:w-full">
      {t("status")}
    </Button>
  ) : null;
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="flex h-16 items-center gap-2.5 border-b px-10 max-md:h-auto max-md:border-0 max-md:px-5 max-md:pt-7">
        <span className="flex size-7.5 items-center justify-center rounded-lg bg-foreground font-mono text-caption text-background">
          {t("mark")}
        </span>
        <span className="font-semibold">{productName}</span>
        <span className="flex-1" />
        <span className="flex gap-2.5 max-md:hidden">
          {statusPageUrl ? (
            <Button variant="link" render={<a href={statusPageUrl} />}>
              {t("status")}
            </Button>
          ) : null}
          {supportEmail ? (
            <Button variant="link" render={<a href={`mailto:${supportEmail}`} />}>
              {t("support")}
            </Button>
          ) : null}
        </span>
      </header>
      <main className="grid flex-1 grid-cols-[1.1fr_1fr] items-center gap-16 px-30 max-md:flex max-md:flex-col max-md:items-stretch max-md:gap-0 max-md:px-5 max-md:pb-7">
        <div className="flex flex-col gap-4.5 max-md:flex-1 max-md:justify-center">
          <span className="text-primary md:hidden">
            <Icon name="wrench" />
          </span>
          <p className="m-0 font-mono text-caption tracking-widest text-muted-foreground uppercase">{t("eyebrow")}</p>
          <h1 className="m-0 text-heading-lg font-medium tracking-tight">
            {time ? t("titleAt", { time }) : t("titleSoon")}
          </h1>
          <p className="m-0 max-w-130 text-body-lg text-muted-foreground">{t("text")}</p>
          <div className="mt-1.5 flex gap-2.5 max-md:hidden">{status}</div>
        </div>
        <aside className="flex h-110 items-center justify-center overflow-hidden rounded-2xl bg-muted bg-dot-grid max-md:hidden">
          <Card size="sm" raised className="w-65">
            <CardContent>
              <div className="flex flex-col gap-2.5">
                <span className="text-primary">
                  <Icon name="wrench" />
                </span>
                <span className="font-mono text-heading-lg font-medium">{time ?? "—"}</span>
                <span className="font-mono text-caption text-muted-foreground">{time ? timeZone : ""}</span>
              </div>
            </CardContent>
          </Card>
        </aside>
        <div className="md:hidden">{status}</div>
      </main>
      <footer className="flex h-14 items-center gap-5 border-t px-10 text-caption text-muted-foreground max-md:hidden">
        <span>© 2026 {productName}</span>
      </footer>
    </div>
  );
}
