# ADR 0015 — Knowledge: eve's wiki, knowledge graph and hybrid RAG in Postgres

- Status: Accepted (2026-12-19, founder approved the proposal in the project chat; graph view changed to Obsidian style with the ui-agent Knowledge Graph the same day)
- Roadmap: F0.3, F4.3 (provenance, R1), F4.10 (wiki, graph, hybrid search, R2)
- Related: ADR 0002 (eve), ADR 0005 (tenant isolation), ADR 0006 (data residency), ADR 0012 (the engine decides, eve proposes)

## Problem

eve builds and maintains product models from price lists, spec sheets and interviews. Plain retrieval over document chunks finds passages, but loses what the company already decided ("for us 'a incasso' means…", exceptions agreed with a supplier) and cannot answer "where does this Rule come from?" or "what changes if this price list changes?". The technician needs to see and correct what eve believes, and every proposal must stay traceable to a source.

## Options

1. **Vector RAG only** (chunks + embeddings). Simple, but no memory of decisions, no navigable provenance, weak on multi-hop questions.
2. **Dedicated graph database** (e.g. Neo4j) next to Postgres. Strong graph queries, but a second datastore to isolate per tenant, back up and keep in the EU, for a single part-time developer.
3. **LLM wiki + knowledge graph + hybrid search, all in Postgres** (pgvector for chunks, link tables for the graph, recursive queries for traversal).

## Decision

Option 3, in two steps.

**R1 — provenance only.** Every element eve proposes (Module, attribute, option, Rule, Constraint, formula, price) stores its source: document, page, passage. The review screen and the editor show it. No wiki, no graph view.

**R2 — knowledge layer:**

- **Wiki per tenant.** eve writes and updates pages from interviews and documents: products, commercial rules, exceptions, glossary. Every sentence carries its source; the technician reads, edits and approves pages, with history. It is eve's memory and the base for her proposals.
- **Knowledge graph.** Link tables connect source passage → wiki page → model element (Module, Rule, Constraint, price item). Shown Obsidian-style with the **Knowledge Graph** component from ui-agent (screens F16–F19): a force-directed graph where wiki pages are dots sized by links, sources are squares, tags are diamonds and model elements are rings; choosing a note lights its links, search lights matches, changed sources and elements without a source get a coloured ring. Wiki pages link to each other with `[[wikilinks]]` (a dashed link is a page not written yet) and each page shows its local graph (notes one link away). React Flow stays for the low-code editors (D3, D37–D42, K8), where people edit structure; the knowledge graph is for exploring, not editing.
- **Hybrid search.** Vector search over chunks (pgvector), then expansion along graph links, results always with citations. Used by eve and by people (F7).

All of it lives in the tenant's Postgres schema, with the same isolation (ADR 0005) and EU residency (ADR 0006). Embeddings come from EU-hosted models through the AI Gateway; customer documents are never used for training.

## Boundary with the engine

Knowledge feeds eve; it never decides. Validity, allowed values, prices, BOM and drawings are computed only by the deterministic engine from the published model (ADR 0012). A wiki page or a graph link never changes a model: eve turns knowledge into **proposals** on a draft, a person accepts them, the engine validates them. When a source changes, eve proposes an update (F4.11), it does not apply it.

## Consequences

- Schema: `kb_chunk` (with vector), `kb_page`, `kb_page_revision`, `kb_link` (from, to, kind, source passage); all tenant-scoped.
- Proposals without a source are rejected at the API level; the eval set (F4.6, F4.10) checks that citations point to the right passage.
- Wiki pages are stored as Markdown with `[[wikilinks]]`, so an export to an Obsidian vault is possible later (proposed as an R2 option, not decided).
- Graph views are read-mostly: editing happens in the wiki editor or the model editor, never by dragging knowledge edges into the model.
- If graph queries outgrow recursive SQL, revisit option 2 with data from production; the link tables export cleanly.
