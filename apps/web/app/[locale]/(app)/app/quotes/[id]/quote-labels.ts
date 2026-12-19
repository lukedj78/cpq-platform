import { getTranslations } from "next-intl/server";
import type { QuotePdfLabels } from "@/lib/quote/quote-pdf";

/** The PDF's words, in the quote's locale. */
export async function quoteLabels(
  locale: string,
  version: number,
  hash: string,
): Promise<QuotePdfLabels & { yes: string; no: string }> {
  const t = await getTranslations({ locale, namespace: "QuotePdf" });
  return {
    quote: t("quote"),
    issuedBy: t("issuedBy"),
    configuration: t("configuration"),
    product: t("product"),
    version: t("version"),
    priceDate: t("priceDate"),
    choices: t("choices"),
    price: t("price"),
    net: t("net"),
    vat: t("vat"),
    gross: t("gross"),
    footer: t("footer", { version, hash }),
    yes: t("yes"),
    no: t("no"),
  };
}
