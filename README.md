# cpq-platform

AI-native product configuration platform (CPQ): a deterministic configuration engine at the core, with eve as the AI layer for modelling, and web, API, SDK and MCP as interfaces.

- Product brief: [docs/product/master-prompt-v2.md](docs/product/master-prompt-v2.md)
- Roadmap (phases, features, tasks): [roadmap/roadmap.md](roadmap/roadmap.md), source in `roadmap/roadmap_data.py`
- Work is tracked in GitHub Issues: one milestone per phase, labels `release:`, `area:`, `priority:`, `tipo:`.

Development follows the [dev-flow](https://github.com/lukedj78/dev-flow) skills.

## Develop

Requirements: Node 24, pnpm (version pinned in `package.json#packageManager`, via Corepack), Postgres (Neon in the EU for shared environments).

```bash
pnpm install
cp .env.example apps/web/.env.local     # fill in the values; never commit them
pnpm --filter @cpq-platform/db db:migrate                 # as the OWNER (OWNER_DATABASE_URL)
APP_DB_PASSWORD=… psql -X "$OWNER_DATABASE_URL" -f packages/db/scripts/create-app-login.sql
pnpm dev                                                  # http://localhost:3000
```

Without `RESEND_API_KEY`, in local development the sign-in code is printed in the server log. Outside production every email goes to `EMAIL_DEV_REDIRECT_TO` (ADR 0014).

| Command | What it runs |
|---|---|
| `pnpm lint` | design-system lint (Oxlint), Biome, package boundaries |
| `pnpm typecheck` | TypeScript 7 in every package |
| `pnpm test` | Vitest, including tenant isolation (RLS) and the email redirect |
| `pnpm build` | Next.js production build |

Layout: `apps/web` (Next.js 16, the eve agent will live in `apps/web/agent`), `packages/{config,contracts,engine,db,email,auth,services,ui}`. Who may import whom is in `boundaries.json` (ADR 0001).
