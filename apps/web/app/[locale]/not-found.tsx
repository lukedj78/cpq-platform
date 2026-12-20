import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { NotFoundPage } from "@/components/system/not-found-page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("NotFound");
  return { title: t("title") };
}

/** Board Z1, for a page that calls notFound() and for any address under a language that matches no page. */
export default function NotFound() {
  return <NotFoundPage />;
}
