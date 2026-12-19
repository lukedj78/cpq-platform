# ADR 0001 — Repository topology: one web app in a monorepo with domain packages

- Status: Accepted (2026-12-19, founder decision)
- Roadmap: F0.3.1

## Problem
The configuration engine must be usable without Next.js (SDK, MCP, future npm runtime), while eve has no consumer other than the web app.

## Alternatives
1. Single Next.js app, engine as a folder with import rules.
2. Monorepo, one web app with eve inside it and domain packages with enforced boundaries (dev-flow shape 1b, `web-agent-inapp`).
3. Monorepo with `apps/web` and `apps/agent` (shape 2).

## Decision
Option 2: `stack.framework = "monorepo"`, `stack.monorepo.topology = "web-agent-inapp"`. Layout: `apps/web` (Next.js, eve in `apps/web/agent/`), `packages/engine` (pure TypeScript), `packages/db`, later `packages/sdk`. `boundaries.json` + `check_boundaries.py` enforce that `engine` imports nothing from web, db, AI or ORM.

## Rationale
Engine independence is a hard requirement (master prompt v2 §2.1); a package with enforced boundaries guarantees it. Eve has no second consumer, its own deploy cadence or extra channels, so a separate agent app is overhead.

## Trade-offs
Workspace overhead on every command, accepted for the boundary. Moving eve to `apps/agent` later is a directory move (dev-flow topology policy).

## Future impact
New packages are extracted with `monorepo-add-shared-package` when a boundary proves necessary, not upfront.
