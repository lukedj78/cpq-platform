import { modelService } from "@cpq-platform/services";
import { buttonVariants } from "@cpq-platform/ui/components/button-variants";
import { Empty, EmptyDescription, EmptyHeader } from "@cpq-platform/ui/components/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@cpq-platform/ui/components/item";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

/** The catalogue sales configure from: published products at their latest version. */
export default async function ConfigureIndex() {
  const ctx = await getServiceContext();
  const t = await getTranslations("Configure");
  const products = await modelService.listPublished(getDb(), ctx);
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-10">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-medium">{t("title")}</h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </header>
      {products.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyDescription>{t("empty")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ItemGroup>
          {products.map((p) => (
            <Item key={p.productId} variant="outline">
              <ItemContent>
                <ItemTitle>{p.name}</ItemTitle>
                <ItemDescription>{t("version", { number: p.number })}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <Link href={`/app/configure/${p.productId}`} className={buttonVariants({ size: "sm" })}>
                  {t("open")}
                </Link>
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      )}
    </main>
  );
}
