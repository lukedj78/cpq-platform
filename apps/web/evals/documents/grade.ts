import {
  applyCommand,
  checkDraft,
  compile,
  type DraftDocument,
  emptyDraft,
  evaluate,
  type Selections,
} from "@cpq-platform/engine";
import { saysWords } from "@cpq-platform/services";
import type { DocumentCase, EvalDocument } from "./cases";

/** What eve sent to propose_from_documents. */
export interface Reading {
  proposals: { title?: unknown; command?: unknown; sources?: unknown; confidence?: unknown }[];
  questions: { question?: unknown; context?: unknown }[];
}

export interface ReadingGrade {
  /** F4.6.2: how many of the sources eve cites say what she quotes, 0 to 1. */
  grounding: number;
  /** F4.6.3: what she proposed that no document says. */
  inventions: string[];
  /** What the engine finds wrong with the draft the proposals make, or null when it is what the documents say. */
  wrong: string | null;
  /** What she should have asked and did not. */
  unasked: string[];
}

/** Every number a document writes, in each unit eve may turn it into: metres to millimetres, euro to cents. */
function numbersIn(documents: EvalDocument[]): Set<string> {
  const out = new Set<string>(["0", "1"]);
  for (const { text } of documents.flatMap((d) => d.passages))
    for (const m of text.matchAll(/\d{1,3}(?:[. ]\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?/g)) {
      const n = /^\d{1,3}(?:[. ]\d{3})+/.test(m[0])
        ? Number(m[0].replace(/[. ]/g, "").replace(",", "."))
        : Number(m[0].replace(",", "."));
      for (const unit of [1, 10, 100, 1000, 0.1, 0.01, 0.001]) out.add(String(Number((n * unit).toFixed(6))));
    }
  return out;
}

/** The figures of a command that say something about the product; a priority or a divisor only says how to compute. */
function figuresOf(value: unknown, key = ""): string[] {
  if (["priority", "divisor", "schemaVersion", "step"].includes(key)) return [];
  if (typeof value === "number") return [String(value)];
  if (key === "amount" && typeof value === "string") return [value];
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => figuresOf(v, Array.isArray(value) ? key : k));
}

/** Every id and label a command gives a name to. */
function namesOf(value: unknown): string[] {
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) =>
    (k === "id" || k === "label") && typeof v === "string" ? [v] : namesOf(v),
  );
}

const names = (e: { id: string; label?: string }, piece: string) =>
  `${e.id} ${e.label ?? ""}`.toLowerCase().includes(piece.toLowerCase());

/** A case's configuration in the names eve gave; a string says what is not there. */
function inHerWords(document: DraftDocument, selections: Record<string, string | number | boolean>) {
  const out: Record<string, string | number | boolean> = {};
  for (const [piece, value] of Object.entries(selections)) {
    const a = document.model.attributes.find((x) => names(x, piece));
    if (!a) return `no attribute named «${piece}»`;
    if (!("options" in a)) {
      out[a.id] = value;
      continue;
    }
    const option = a.options.find((o) => names(o, String(value)));
    // A yes or no may come as two options: the case then says nothing about it.
    if (!option && typeof value === "boolean") continue;
    if (!option) return `«${a.id}» has no option «${value}»`;
    out[a.id] = option.id;
  }
  return out;
}

/** The verdict on one reading. Pure: the same in the eval and in the unit test that keeps the cases honest. */
export function gradeReading(c: DocumentCase, { proposals, questions }: Reading): ReadingGrade {
  const sources = proposals.map((p) => (Array.isArray(p.sources) ? (p.sources as Record<string, unknown>[]) : []));
  const holds = (s: Record<string, unknown>) => {
    const text = c.documents.find((d) => d.id === s.documentId)?.passages.find((p) => p.position === s.position)?.text;
    return text !== undefined && typeof s.quote === "string" && saysWords(text, s.quote);
  };
  // A proposal with no source counts as one that does not hold.
  const cited = sources.flatMap((all) => (all.length ? all.map(holds) : [false]));

  const said = numbersIn(c.documents);
  const inventions = proposals.flatMap((p) => {
    const title = String(p.title ?? "");
    const named = namesOf(p.command).filter((n) => c.silent.some((r) => r.test(n)));
    const figures = figuresOf(p.command).filter((n) => !said.has(n));
    return [...named, ...figures].map((what) => `${title}: ${what}`);
  });

  const asked = questions.map((q) => `${String(q.question ?? "")} ${String(q.context ?? "")}`);
  return {
    grounding: cited.length === 0 ? 0 : cited.filter(Boolean).length / cited.length,
    inventions,
    wrong: wrongWith(
      c,
      proposals.map((p) => p.command),
    ),
    unasked: c.asks.filter((r) => !asked.some((q) => r.test(q))).map(String),
  };
}

function wrongWith(c: DocumentCase, commands: unknown[]): string | null {
  let document = emptyDraft("prodotto", c.product);
  for (const [i, command] of commands.entries()) {
    const r = applyCommand(document, command);
    if (!r.ok) return `proposal ${i + 1} refused: ${r.message}`;
    document = r.document;
  }
  const missing = c.attributes.filter((piece) => !document.model.attributes.some((a) => names(a, piece)));
  if (missing.length > 0) return `nothing named ${missing.join(", ")}`;
  const draft = checkDraft(document);
  if (!draft.publishable)
    return draft.diagnostics
      .filter((d) => d.level === "error")
      .map((d) => d.message)
      .join("; ");
  const cm = compile(document.model);
  for (const { selections, allowed } of c.expect) {
    const mine = inHerWords(document, selections);
    if (typeof mine === "string") return mine;
    // What the case does not name may be left to choose: only a refusal counts.
    const { status } = evaluate(cm, mine as Selections);
    if ((status !== "invalid") !== allowed) return `${JSON.stringify(selections)} is ${status}`;
  }
  return null;
}
