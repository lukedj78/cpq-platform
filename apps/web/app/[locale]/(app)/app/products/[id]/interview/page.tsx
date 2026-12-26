import { can, eveProposalsService, interviewTopics, modelService } from "@cpq-platform/services";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { InterviewView } from "./_components/interview-view";

/**
 * Board F12 (F4.7): a person who knows the product tells eve about it, one question at a time. Questions and answers
 * are the product's, word for word, so an interview goes on where it was; what eve draws from them waits in the review
 * (board F3), and nothing enters the draft before a person accepts it (ADR 0002).
 */
export default async function InterviewPage({ params }: PageProps<"/[locale]/app/products/[id]/interview">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const db = getDb();
  const [overview, review] = await found(
    Promise.all([modelService.getOverview(db, ctx, id), eveProposalsService.review(db, ctx, id)]),
  );
  const questions = review.questions.filter((q) => q.topic !== null);
  const last = questions.at(-1)?.topic;
  const { model } = review.ifAllAccepted.document;
  return (
    <InterviewView
      productId={id}
      code={productCode(overview.key)}
      questions={questions}
      topics={interviewTopics.map((topic) => {
        const about = questions.filter((q) => q.topic === topic);
        const answered = about.filter((q) => q.status === "answered").length;
        // Covered once eve has moved on from it with an answer.
        return { topic, answered, covered: answered > 0 && last !== topic && about.every((q) => q.status !== "open") };
      })}
      draft={{
        modules: model.modules.length,
        attributes: model.attributes.length,
        rules: model.rules.length + model.constraints.length,
        valid: review.ifAllAccepted.publishable,
        waiting: review.proposals.filter((p) => p.status === "open").length,
      }}
      canAnswer={can(ctx, "model:edit")}
    />
  );
}
