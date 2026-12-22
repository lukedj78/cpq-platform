import { quoteService } from "@cpq-platform/services";
import { quoteData } from "@/lib/quote/quote-data";
import { quoteLogo } from "@/lib/quote/quote-logo";
import { renderQuotePdf } from "@/lib/quote/quote-pdf";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { quoteLabels } from "../quote-labels";

/** The quote PDF, rendered from the stored snapshot: the same quote always gives the same file. */
export async function GET(_req: Request, { params }: RouteContext<"/[locale]/app/quotes/[id]/pdf">) {
  const { locale, id } = await params;
  const ctx = await getServiceContext();
  const quote = await quoteService.get(getDb(), ctx, id);
  const labels = await quoteLabels(locale, quote.versionNumber, quote.documentSha256.slice(0, 12));
  // The brand frozen with the quote (C38): its logo is fetched here, the rest is in the snapshot.
  const pdf = await renderQuotePdf(
    quoteData(quote, locale, labels),
    labels,
    locale,
    await quoteLogo(quote.issuer.brand?.logo),
  );
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${quote.code}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
