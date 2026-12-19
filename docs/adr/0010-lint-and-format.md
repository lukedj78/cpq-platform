# ADR 0010 — Lint and format: Biome, Oxlint for the design-system lint

- Status: Accepted (2026-12-19, at scaffold)
- Roadmap: F0.3.8, F2.1.4

## Decision

- **Biome** formats and lints the code across the repo (`packages/config/biome.base.json`, extended by the root `biome.json`). Docs, `.workflow`, `roadmap` and `spike` are outside its scope. Vendored shadcn primitives (`packages/ui/src/components`, `hooks`, `lib`) and the dev-flow tooling scripts are formatted but not linted by Biome: they are upstream code.
- **Oxlint** runs the design-system lint (`@shadcn/lint` plus the `design/*` rules, `.oxlintrc.json`), with the rules at `error` from day one and no cap: `scripts/lint-changed.mjs` fails on any error and on any warning in a file the branch changes.
- Why Oxlint and not ESLint: the repo is on **TypeScript 7** (the native port), which has no JavaScript compiler API, so `@typescript-eslint/parser` cannot read it. `@shadcn/lint` loads as an Oxlint JS plugin.
- The **write-time guard** (`scripts/guard/`, hooks in `.claude/settings.json`) refuses hand-made UI when an agent writes a file.
- `pnpm lint` = design lint on changed files + Biome + `check_boundaries.py` + package lints.

## Consequences

Upgrading Oxlint: re-run `setup_design_lint.py --check`. When `@typescript-eslint` supports TypeScript 7, ESLint becomes an option again; nothing else depends on it.
