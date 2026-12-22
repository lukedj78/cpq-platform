import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent } from "@cpq-platform/ui/components/card";
import { Icon } from "@cpq-platform/ui/components/icon";
import { getTranslations } from "next-intl/server";
import { SignOutButton } from "./sign-out-button";

type Props = {
  productName: string;
  organization: string;
  statusPageUrl: string;
  supportEmail: string;
};

/**
 * Board Z10: what a suspended organization's people see in place of the app (F2.12.2). Every function is off for
 * it (F2.10), the widget on its site shows a courtesy message, and its data stays as it was.
 */
export async function SuspendedPage({ productName, organization, statusPageUrl, supportEmail }: Props) {
  const t = await getTranslations("Suspended");
  const support = supportEmail ? (
    <Button render={<a href={`mailto:${supportEmail}`} />} className="max-md:w-full">
      <Icon name="mail" />
      {t("contact")}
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
            <Icon name="pause" />
          </span>
          <p className="m-0 font-mono text-caption tracking-widest text-muted-foreground uppercase">{t("eyebrow")}</p>
          <h1 className="m-0 text-heading-lg font-medium tracking-tight">
            <span className="max-md:hidden">{t("title", { organization })}</span>
            <span className="md:hidden">{t("titleShort")}</span>
          </h1>
          <p className="m-0 max-w-130 text-body-lg text-muted-foreground">
            <span className="max-md:hidden">{t("text")}</span>
            <span className="md:hidden">{t("textShort")}</span>
          </p>
          <div className="mt-1.5 flex gap-2.5 max-md:hidden">
            {support}
            <SignOutButton label={t("signOut")} />
          </div>
        </div>
        <aside className="flex h-110 items-center justify-center overflow-hidden rounded-2xl bg-muted bg-dot-grid max-md:hidden">
          <Card size="sm" raised className="w-65">
            <CardContent>
              <div className="flex flex-col gap-2.5">
                <span className="text-primary">
                  <Icon name="pause" />
                </span>
                <span className="font-mono text-heading-lg font-medium">—</span>
              </div>
            </CardContent>
          </Card>
        </aside>
        <div className="flex flex-col gap-2 md:hidden">{support}</div>
      </main>
      <footer className="flex h-14 items-center gap-5 border-t px-10 text-caption text-muted-foreground max-md:hidden">
        <span>© 2026 {productName}</span>
      </footer>
    </div>
  );
}
