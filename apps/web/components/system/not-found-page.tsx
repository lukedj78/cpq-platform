import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemContent, ItemGroup } from "@cpq-platform/ui/components/item";
import { Stage } from "@cpq-platform/ui/components/stage";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

const shortcuts = [
  { key: "products", href: "/app/products" },
  { key: "quotes", href: "/app/quotes" },
  { key: "settings", href: "/app/settings/members" },
] as const;

/**
 * Board Z1: the page that does not exist. Brand on top, the explanation with the app's main pages and the way home on
 * the left, the status code on a dotted stage on the right. On a phone: the brand, the words in the middle and one
 * button at the foot.
 */
export async function NotFoundPage() {
  const t = await getTranslations("NotFound");
  const shell = await getTranslations("AuthShell");
  const locale = await getLocale();
  const format = await getFormatter();
  return (
    <div className="flex min-h-svh flex-col bg-background max-sm:gap-4 max-sm:px-5 max-sm:py-7">
      <header className="flex items-center gap-2.5 sm:box-content sm:h-16 sm:border-b sm:border-border sm:px-10">
        <span className="flex size-7.5 items-center justify-center rounded-lg bg-foreground font-mono text-caption text-background">
          {shell("mark")}
        </span>
        <span className="font-semibold">{shell("product")}</span>
        <span className="flex-1" />
        <span className="flex gap-2.5 text-ink-soft max-sm:hidden">
          <span>{t("status")}</span>
          <span>{t("help")}</span>
        </span>
      </header>
      <main className="grid flex-1 items-center gap-16 sm:px-10 lg:grid-cols-[1.1fr_1fr] lg:px-30">
        <div className="flex flex-col gap-4.5 max-sm:gap-3.5">
          <Icon name="file-x" size={32} tone="brand" className="mb-2 sm:hidden" />
          <p className="font-mono text-mono-label leading-mono-label font-medium sm:leading-normal tracking-wide text-muted-foreground uppercase">
            {t("eyebrow")}
          </p>
          <h1 className="text-headline-system-sm leading-headline-system-sm font-medium tracking-headline-system sm:text-headline-system sm:leading-headline-system">
            {t("title")}
          </h1>
          <p className="max-w-130 text-ink-quiet sm:text-lead-system">{t("text")}</p>
          <ItemGroup aria-label={t("shortcuts")} className="max-w-115 max-sm:hidden">
            {shortcuts.map((s) => (
              <Item key={s.key} size="link" render={<Link href={s.href} />}>
                <ItemContent>
                  <span>{t(s.key)}</span>
                </ItemContent>
                <Icon name="chevron-right" />
              </Item>
            ))}
          </ItemGroup>
          <span className="mt-1.5 flex gap-2.5 max-sm:hidden">
            <Button render={<Link href="/app" />}>{t("home")}</Button>
            {/* Search is not built yet: the board's button stays, and says so. */}
            <Button variant="outline" aria-disabled title={t("soon")}>
              <Icon name="search" />
              {t("search")}
            </Button>
          </span>
        </div>
        <Stage className="h-110 max-lg:hidden">
          <Card padding="lg" gap="board" raised className="w-75 items-start text-start">
            <Icon name="file-x" size={28} tone="brand" />
            <span className="font-mono text-figure-system font-medium tracking-tight">{t("code")}</span>
            {/* When it happened, for whoever reports it (the page is rendered for each visit). */}
            <span className="font-mono text-caption text-muted-foreground">
              {format.dateTime(new Date(), { dateStyle: "medium", timeStyle: "short" })}
            </span>
          </Card>
        </Stage>
      </main>
      <span className="flex sm:hidden">
        <Button size="bar" render={<Link href="/app" />}>
          {t("home")}
        </Button>
      </span>
      <footer className="box-content flex h-14 items-center gap-5 border-t border-border px-10 text-caption text-muted-foreground max-sm:hidden">
        <span>
          © {shell("year")} {shell("product")}
        </span>
        <span className="flex-1" />
        <span>{shell("privacy")}</span>
        <span>{shell("terms")}</span>
        <span>{shell(`locales.${locale}`)}</span>
      </footer>
    </div>
  );
}
