import type { QuoteView } from "@cpq-platform/services";
import { quoteData } from "@/lib/quote/quote-data";
import { quoteDrawings } from "@/lib/quote/quote-drawing";
import { quoteLogo } from "@/lib/quote/quote-logo";
import { renderQuotePdf } from "@/lib/quote/quote-pdf";
import { quotePicture } from "@/lib/quote/quote-picture";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { quoteLabels } from "./quote-labels";

/**
 * The quote's PDF from its stored snapshot: the same quote always gives the same file, downloaded or emailed. Each
 * position its pack draws in 3D has its plan, from the frozen choices on the frozen version (F3.8.3), and the picture of
 * its product frozen when it was added (F3.10.7).
 */
export async function quotePdf(quote: QuoteView, locale: string): Promise<Buffer> {
  const labels = await quoteLabels(locale, quote.versionNumber, quote.documentSha256.slice(0, 12));
  const ctx = await getServiceContext();
  const drawings = await quoteDrawings(getDb(), ctx, quote, (id) => quotePicture(ctx.organizationId, id));
  // The brand frozen with the quote (C38): its logo is fetched here, the rest is in the snapshot.
  return renderQuotePdf(
    quoteData(quote, locale, labels),
    labels,
    locale,
    await quoteLogo(quote.issuer.brand?.logo),
    drawings,
  );
}
