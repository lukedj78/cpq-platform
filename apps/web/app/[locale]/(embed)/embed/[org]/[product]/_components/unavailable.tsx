import { Button } from "@cpq-platform/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { getTranslations } from "next-intl/server";

/**
 * Board H8: the widget does not load. Inside a site the organization did not allow (`site`), the page says so and
 * who can fix it. When the product is not in the widget (`product`: withdrawn, unpublished, the widget off), the
 * customer learns it is not on offer and, when the page knows the company's site, how to reach it. Without the
 * company's name (its widget off, an unknown address) the page names no one.
 */
export async function Unavailable({
  reason,
  organizationName,
  site = null,
}: {
  reason: "site" | "product";
  organizationName: string | null;
  site?: string | null;
}) {
  const t = await getTranslations("Widget");
  const named = organizationName !== null;
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-6">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon name={reason === "site" ? "globe" : "package"} />
          </EmptyMedia>
          <EmptyTitle>{reason === "site" ? t("notThisSiteTitle") : t("unavailableTitle")}</EmptyTitle>
          <EmptyDescription>
            {!named
              ? t("unavailableText")
              : reason === "site"
                ? t("notThisSiteText", { organization: organizationName })
                : t("withdrawnText", { organization: organizationName })}
          </EmptyDescription>
        </EmptyHeader>
        {named && reason === "product" && site ? (
          <EmptyContent>
            <Button render={<a href={site} target="_top" />}>{t("contact", { organization: organizationName })}</Button>
          </EmptyContent>
        ) : null}
      </Empty>
    </main>
  );
}
