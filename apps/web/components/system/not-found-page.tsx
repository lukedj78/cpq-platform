import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemContent, ItemGroup } from "@cpq-platform/ui/components/item";
import { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SystemPage } from "./system-page";

const shortcuts = [
  { key: "products", href: "/app/products" },
  { key: "quotes", href: "/app/quotes" },
  { key: "settings", href: "/app/settings/members" },
] as const;

/** Board Z1: the page that does not exist, with the app's main pages and the way home. */
export async function NotFoundPage() {
  const t = await getTranslations("NotFound");
  const format = await getFormatter();
  return (
    <SystemPage
      icon="file-x"
      eyebrow={t("eyebrow")}
      title={t("title")}
      text={t("text")}
      code={t("code")}
      // When it happened, for whoever reports it (the page is rendered for each visit).
      stamp={format.dateTime(new Date(), { dateStyle: "medium", timeStyle: "short" })}
      actions={
        <>
          <Button render={<Link href="/app" />}>{t("home")}</Button>
          {/* Search is not built yet: the board's button stays, and says so. */}
          <Button variant="outline" aria-disabled title={t("soon")}>
            <Icon name="search" />
            {t("search")}
          </Button>
        </>
      }
    >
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
    </SystemPage>
  );
}
