import { quoteService } from "@cpq-platform/services";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { quotePdf } from "../quote-file";

/** The quote PDF, rendered from the stored snapshot: the same quote always gives the same file. */
export async function GET(_req: Request, { params }: RouteContext<"/[locale]/app/quotes/[id]/pdf">) {
  const { locale, id } = await params;
  const ctx = await getServiceContext();
  const quote = await found(quoteService.get(getDb(), ctx, id));
  const pdf = await quotePdf(quote, locale);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${quote.code}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
