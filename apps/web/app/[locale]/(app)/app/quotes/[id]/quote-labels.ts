import { QUOTE_VALIDITY_DAYS } from "@cpq-platform/services";
import { getTranslations } from "next-intl/server";
import type { QuotePdfLabels } from "@/lib/quote/quote-pdf";

/** The PDF's words, in the quote's locale. */
export async function quoteLabels(
  locale: string,
  version: number,
  hash: string,
): Promise<QuotePdfLabels & { yes: string; no: string; pieces: string; surcharge: string; discount: string }> {
  const t = await getTranslations({ locale, namespace: "QuotePdf" });
  return {
    quote: t("quote"),
    issuedBy: t("issuedBy"),
    configuration: t("configuration"),
    product: t("product"),
    version: t("version"),
    priceDate: t("priceDate"),
    choices: t("choices"),
    positions: t("positions"),
    extras: t("extras"),
    drawings: t("drawings"),
    drawingMeasures: (d) => t("drawingMeasures", d),
    price: t("price"),
    unitPrice: t("unitPrice"),
    quantity: t("quantity"),
    tierDiscount: t("tierDiscount"),
    customer: t("customer"),
    vatNumber: t("vatNumber"),
    validUntil: (date) => t("validUntil", { date }),
    validDays: t("validDays", { days: QUOTE_VALIDITY_DAYS }),
    net: t("net"),
    vat: t("vat"),
    gross: t("gross"),
    footer: t("footer", { version, hash }),
    yes: t("yes"),
    no: t("no"),
    pieces: t("pieces"),
    surcharge: t("surcharge"),
    discount: t("discount"),
  };
}
