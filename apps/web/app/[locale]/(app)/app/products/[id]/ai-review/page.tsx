import { can, eveProposalsService, modelService, passageKey } from "@cpq-platform/services";
import { getLocale, getTranslations } from "next-intl/server";
import { aroundQuote, describeProposal, kindOf } from "@/lib/model/proposed";
import { modelWords } from "@/lib/model/words";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { type ProposalView, ReviewView, type SourceView } from "./_components/review-view";

/**
 * Board F3 (F4.5): what eve drew from a product's documents, change by change, each beside the words it comes from.
 * A person accepts, changes or refuses each one; the engine checks it before it enters the draft (ADR 0002).
 */
export default async function AiReviewPage({ params }: PageProps<"/[locale]/app/products/[id]/ai-review">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const db = getDb();
  const [overview, draft, review] = await found(
    Promise.all([
      modelService.getOverview(db, ctx, id),
      modelService.getDraft(db, ctx, id),
      eveProposalsService.review(db, ctx, id),
    ]),
  );
  const [t, tm, locale] = await Promise.all([getTranslations("AiReview"), getTranslations("Map"), getLocale()]);
  const after = review.ifAllAccepted.document;
  const words = modelWords(after.model, tm, locale);
  const proposals = review.proposals.map((p): ProposalView => {
    const sources = p.sources.map((s): SourceView => {
      if (s.type === "answer") return { kind: "answer", name: s.question, quote: s.quote, passage: null, href: null };
      const text = review.passages[passageKey(s)];
      return {
        kind: "passage",
        name: s.page === null ? s.document : t("page", { document: s.document, page: s.page }),
        quote: s.quote,
        passage: text === undefined ? null : aroundQuote(text, s.quote),
        href:
          text === undefined ? null : `/api/documents/${s.documentId}/file${s.page === null ? "" : `#page=${s.page}`}`,
      };
    });
    return {
      id: p.id,
      title: p.title,
      kind: kindOf(p.command),
      command: p.command,
      ...describeProposal(p.command, draft.document, after, { t, words, locale }),
      sources,
      confidence: p.confidence,
      conflict: p.conflict,
      status: p.status,
    };
  });
  const documents = new Set(
    review.proposals.flatMap((p) => p.sources.flatMap((s) => (s.type === "passage" ? [s.documentId] : []))),
  ).size;
  return (
    <ReviewView
      productId={id}
      code={productCode(overview.key)}
      label={overview.name}
      draft={{ number: draft.number, publishable: draft.publishable, status: draft.status }}
      document={after}
      documents={documents}
      proposals={proposals}
      validIfAll={review.ifAllAccepted.publishable && review.ifAllAccepted.refused.length === 0}
      canDecide={can(ctx, "model:edit")}
    />
  );
}
