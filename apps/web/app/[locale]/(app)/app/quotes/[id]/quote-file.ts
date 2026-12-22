import type { QuoteView } from "@cpq-platform/services";
import { quoteData } from "@/lib/quote/quote-data";
import { quoteLogo } from "@/lib/quote/quote-logo";
import { renderQuotePdf } from "@/lib/quote/quote-pdf";
import { quoteLabels } from "./quote-labels";

/** The quote's PDF from its stored snapshot: the same quote always gives the same file, downloaded or emailed. */
export async function quotePdf(quote: QuoteView, locale: string): Promise<Buffer> {
  const labels = await quoteLabels(locale, quote.versionNumber, quote.documentSha256.slice(0, 12));
  // The brand frozen with the quote (C38): its logo is fetched here, the rest is in the snapshot.
  return renderQuotePdf(quoteData(quote, locale, labels), labels, locale, await quoteLogo(quote.issuer.brand?.logo));
}
