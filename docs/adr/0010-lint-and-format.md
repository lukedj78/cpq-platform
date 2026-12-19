# ADR 0010 — Lint and format: Biome plus the design-system lint

- Status: Proposed (to confirm at scaffold)
- Roadmap: F0.3.8

The `web-agent-inapp` topology ships Biome in a single `packages/config` (monorepo-bootstrap). dev-flow golden rule 3 requires the design-system lint (`@shadcn/lint`, ESLint-based) and the primitives guard on the web app. Proposal: Biome for formatting and general lint across the repo; the design-system lint and guard on `apps/web` only, as monorepo-bootstrap wires them. Confirm against `monorepo-bootstrap/references/boundaries.md` at scaffold.
