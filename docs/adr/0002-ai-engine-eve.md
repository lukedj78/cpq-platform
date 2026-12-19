# ADR 0002 — AI engine: eve inside the web app

- Status: Accepted (2026-12-19, founder decision)
- Roadmap: F0.3.2

## Problem
The product needs an agent that interviews technicians, reads documents and edits the model in conversation.

## Alternatives
1. eve (`eve-agent`, dev-flow's agent engine) via Vercel AI Gateway.
2. Vercel AI SDK called directly from `apps/web`.

## Decision
eve, `stack.agent = "eve"`, in `apps/web/agent/` (ADR 0001). Models through the AI Gateway with EU-compatible providers (ADR 0006).

## Rationale
Stays inside the dev-flow pipeline (`eve-agent` scaffold and capability mode, evals). Tools, sessions and observability come with the framework.

## Rules
- eve never writes the model directly: it calls the model-editing commands (ADR 0004), which write to a draft.
- Every AI output passes the metamodel's Zod validation; free text never enters the model.
- Publication always requires human approval.
- Customer documents are never used for training.

## Trade-offs
Dependency on a young framework; mitigated because the engine and commands do not depend on eve.
