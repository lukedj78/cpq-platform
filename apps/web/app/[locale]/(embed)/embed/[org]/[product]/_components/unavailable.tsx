import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { getTranslations } from "next-intl/server";

/**
 * Board H8: the widget does not load. The end customer is not told why (an unpublished product, a widget switched
 * off): the organization sees that in its settings.
 */
export async function Unavailable() {
  const t = await getTranslations("Widget");
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon name="ban" />
          </EmptyMedia>
          <EmptyTitle>{t("unavailableTitle")}</EmptyTitle>
          <EmptyDescription>{t("unavailableText")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </main>
  );
}
