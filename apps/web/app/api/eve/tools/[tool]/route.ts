import { SIGNATURE_HEADER, verify } from "@cpq-platform/contracts";
import {
  aiKeysService,
  configureAssistantService,
  documentsService,
  eveBudgetService,
  eveContext,
  eveProposalsService,
  eveRunsService,
  eveTestsService,
  eveVersion,
  listCostMicros,
  modelService,
  platformSettingsService,
  type ServiceContext,
  ServiceError,
} from "@cpq-platform/services";
import { getDb } from "@/lib/server/db";

/**
 * eve's tools, answered by the app (F4.1, ADR 0002). The agent signs each call (lib/eve-signature.ts) and names the
 * person its session belongs to; the role is read from the membership and every service checks its own
 * permissions on the eve channel. eve proposes, the engine decides, a person accepts: apply_change is the one write, and
 * the agent runs it only after the person approved that call (agent/tools/apply_change.ts).
 */
const tools: Record<
  string,
  (ctx: ServiceContext, input: Record<string, unknown>, session: string | null) => Promise<unknown>
> = {
  async list_products(ctx) {
    const rows = await modelService.listProducts(getDb(), ctx);
    return rows.map((p) => ({ id: p.id, key: p.key, name: p.name }));
  },
  async read_draft(ctx, input) {
    const d = await modelService.getDraft(getDb(), ctx, String(input.productId ?? ""));
    return {
      productId: d.productId,
      status: d.status,
      publishable: d.publishable,
      diagnostics: d.diagnostics,
      model: d.document.model,
    };
  },
  async propose_change(ctx, input, session) {
    const productId = String(input.productId ?? "");
    const preview = await modelService.previewCommand(getDb(), ctx, productId, input.command);
    // Board F9: a change the engine accepted waits for the person.
    if (preview.accepted && session)
      await eveRunsService.noteConversation(getDb(), ctx, {
        session,
        productId,
        summary: input.summary,
        event: "proposed",
      });
    return preview;
  },
  /** F4.3: a product's documents, what was already drawn from them and the person's answers. */
  async list_documents(ctx, input) {
    const productId = String(input.productId ?? "");
    const [documents, review] = await Promise.all([
      documentsService.list(getDb(), ctx, { productId }),
      eveProposalsService.review(getDb(), ctx, productId),
    ]);
    return {
      documents: documents.map((d) => ({ id: d.id, name: d.name, kind: d.kind, pages: d.pages, status: d.status })),
      proposals: review.proposals.map((p) => ({ title: p.title, status: p.status })),
      questions: review.questions.map((q) => ({
        id: q.id,
        topic: q.topic,
        question: q.question,
        status: q.status,
        answer: q.answer,
      })),
    };
  },
  async read_document(ctx, input) {
    return documentsService.read(
      getDb(),
      ctx,
      String(input.documentId ?? ""),
      typeof input.from === "number" ? input.from : 0,
    );
  },
  /** F4.3: files proposals and questions for a person (boards F3, F4). The draft does not change. */
  async propose_from_documents(ctx, input, session) {
    return eveProposalsService.propose(
      getDb(),
      ctx,
      String(input.productId ?? ""),
      { proposals: input.proposals, questions: input.questions },
      session,
    );
  },
  /** F4.7: one question of an interview, for the person to answer on its page (board F12). */
  async ask_question(ctx, input, session) {
    const { productId, topic, question, context, options } = input;
    if (!topic) throw new ServiceError("invalid", "topic: an interview's question has one");
    const { asked, refusedQuestions } = await eveProposalsService.propose(
      getDb(),
      ctx,
      String(productId ?? ""),
      { questions: [{ topic, question, context, options }] },
      session,
    );
    if (refusedQuestions[0]) throw new ServiceError("invalid", refusedQuestions[0].reason);
    return { questionId: asked[0] };
  },
  /** F4.4: the product's tests, and the Rules none of them sets off. */
  async read_tests(ctx, input) {
    return eveTestsService.read(getDb(), ctx, String(input.productId ?? ""));
  },
  /** F4.4: files test cases for a person (board E5), each run on the draft first. The draft does not change. */
  async propose_tests(ctx, input, session) {
    return eveTestsService.propose(getDb(), ctx, String(input.productId ?? ""), { tests: input.tests }, session);
  },
  /**
   * Not a tool the model sees: the agent asks it before a model call (agent/lib/own-key.ts). The organization's own
   * Anthropic key (C14), for the caller's own organization only, with the model of the version the platform chose, or null.
   */
  async model_key(ctx) {
    // Board P24: past the month's budget eve calls no model, whoever pays for it.
    await eveBudgetService.require(getDb(), ctx.organizationId);
    const ai = await platformSettingsService.aiForApp(getDb());
    if (!ai.ownKeys) return null;
    const key = await aiKeysService.keyFor(getDb(), ctx.organizationId, "anthropic", process.env.EVE_KEYS_SECRET);
    return key ? { provider: "anthropic", key, model: eveVersion(ai.version).model } : null;
  },
  /**
   * Not a tool the model sees: the agent's usage hook sends each model call's tokens and cost (agent/hooks/usage.ts,
   * roadmap F4.1.5), added to the session's work for board F9.
   */
  async record_usage(ctx, input, session) {
    if (!session) throw new ServiceError("invalid", "usage needs its session");
    await eveRunsService.noteUsage(getDb(), ctx, {
      session,
      inputTokens: input.inputTokens,
      outputTokens: input.outputTokens,
      costUsd: input.costUsd ?? (await listCostUsd(input)),
    });
    return null;
  },
  /** F4.9: what a product offers, from its latest published version. */
  async read_product(ctx, input) {
    return configureAssistantService.read(getDb(), ctx, String(input.productId ?? ""));
  },
  /** F4.9: the engine's answer to a configuration eve proposes, priced for today. Nothing is saved. */
  async propose_configuration(ctx, input) {
    return configureAssistantService.propose(getDb(), ctx, {
      productId: String(input.productId ?? ""),
      selections: input.selections,
      date: new Date().toISOString().slice(0, 10),
      locale: typeof input.locale === "string" && /^[a-z]{2}(-[A-Z]{2})?$/.test(input.locale) ? input.locale : "it",
    });
  },
  async apply_change(ctx, input, session) {
    const d = await modelService.applyCommand(getDb(), ctx, String(input.productId ?? ""), input.command);
    if (session)
      await eveRunsService.noteConversation(getDb(), ctx, {
        session,
        productId: d.productId,
        summary: input.summary,
        event: "applied",
      });
    return { productId: d.productId, status: d.status, publishable: d.publishable, diagnostics: d.diagnostics };
  },
};

/**
 * A call the provider reported no cost for (Anthropic's API on an organization's own key): its tokens at list price,
 * for the model that key runs (agent/lib/model.ts §ownModel).
 */
async function listCostUsd(input: Record<string, unknown>) {
  const n = (v: unknown) => (typeof v === "number" && v > 0 ? v : 0);
  const { version } = await platformSettingsService.aiForApp(getDb());
  const micros = listCostMicros(process.env.EVE_ANTHROPIC_MODEL || eveVersion(version).model, {
    inputTokens: n(input.inputTokens),
    outputTokens: n(input.outputTokens),
    cacheReadTokens: n(input.cacheReadTokens),
    cacheWriteTokens: n(input.cacheWriteTokens),
  });
  return micros / 1_000_000;
}

export async function POST(request: Request, { params }: { params: Promise<{ tool: string }> }) {
  const body = await request.text();
  if (!verify(process.env.EVE_APP_SECRET ?? "", body, request.headers.get(SIGNATURE_HEADER)))
    return Response.json({ ok: false, code: "unauthenticated", message: "unsigned call" }, { status: 401 });
  const tool = tools[(await params).tool];
  if (!tool) return Response.json({ ok: false, code: "not_found", message: "no such tool" }, { status: 404 });
  const { caller, input, session } = JSON.parse(body) as {
    caller: { userId: string; organizationId: string };
    input: Record<string, unknown> | null;
    /** eve's session, so a conversation's changes are one piece of work on board F9. */
    session?: string;
  };
  try {
    const ctx = await eveContext(getDb(), caller);
    return Response.json({
      ok: true,
      result: await tool(ctx, input ?? {}, typeof session === "string" ? session : null),
    });
  } catch (error) {
    if (error instanceof ServiceError) return Response.json({ ok: false, code: error.code, message: error.message });
    throw error;
  }
}
