import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

/** A public page's title and description, from its own messages (`title`, `lead`). */
export async function siteMetadata(
  params: Promise<{ locale: string }>,
  namespace: "Product" | "Trust" | "Demo" | "Contact" | "WidgetDemo",
): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace });
  return { title: `${t("title")} · CPQ Platform`, description: t("lead") };
}
