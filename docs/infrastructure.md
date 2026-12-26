# Infrastructure

What exists outside the repository, where it runs and how to operate it. Names and ids only, never values.

| What | Name | Region | Notes |
|---|---|---|---|
| Vercel project | `cpq-platform` (team `luca-di-gerlandos-projects`, Hobby) | functions `fra1` | root directory `apps/web`, Node 24, production branch `main` at https://cpq-platform-lime.vercel.app, no automatic previews (see Deployments) |
| Postgres, production | Neon `cpq-platform-db` | `eu-central-1` | free plan, Postgres 18 |
| Postgres, previews | Neon `cpq-platform-db-dev` | `eu-central-1` | free plan, shared by every preview |
| Email | Resend | to set up | `RESEND_API_KEY` and a verified sending domain |

## Environment variables

| Variable | Production | Preview | Why |
|---|---|---|---|
| `DATABASE_URL` | yes | yes | pooled connection as `app_user` (no RLS bypass, ADR 0005), one database each |
| `BETTER_AUTH_SECRET` | yes | yes | different per environment |
| `APP_URL` | yes | no | a preview uses its own branch address (`packages/config`) |
| `EMAIL_FROM` | yes | yes | |
| `EMAIL_DEV_REDIRECT_TO` | no | yes | ADR 0014 |
| `EVE_ENABLED` | no | no | `1` runs eve (`apps/web/agent`, ADR 0002) beside the app; each organization still needs the `eve` capability |
| `EVE_MODEL` | no | no | the model eve uses: `fake` (a stand-in that calls nobody) or `gateway:<provider>/<model>` through Vercel AI Gateway, which signs in with the deployment's own token (prototype only, ADR 0006). An organization with its own key (C14) uses that instead; unset, only those organizations have eve |
| `EVE_ANTHROPIC_MODEL` | no | no | the Anthropic model an organization's own key runs, over the one of eve's version chosen in the console (board P24, `packages/services/src/eve-versions.ts`); default `claude-sonnet-5-6` |
| `EVE_KEYS_SECRET` | no | yes | encrypts each organization's own AI provider key (BYOK, board C14): `openssl rand -base64 32`, never in the database; a new value makes the saved keys unreadable, so they are entered again |
| `EVE_APP_SECRET` | no | no | signs eve's tool calls to the app (`lib/eve-signature.ts`); random, the same for the app and the agent |
| `RESEND_API_KEY` | yes | yes | without it a deployment cannot send the sign-in code |
| `PLATFORM_OWNER_EMAILS` | yes | yes | comma-separated; these accounts become platform owner (console, F2.12) |

The owner connections exist only in Vercel's `development` environment, as `NEON_PROD_*` and `NEON_DEV_*`:
the deployed app never receives them.

## Migrations

Run by hand, previews first, before merging a pull request that adds a migration:

```bash
vercel env run -e development -- sh -c 'OWNER_DATABASE_URL="$NEON_DEV_DATABASE_URL_UNPOOLED" pnpm --filter @cpq-platform/db db:migrate'
vercel env run -e development -- sh -c 'OWNER_DATABASE_URL="$NEON_PROD_DATABASE_URL_UNPOOLED" pnpm --filter @cpq-platform/db db:migrate'
```

A pull request that adds a file to `packages/db/migrations/` stays red («Migration guard») until it carries the
label `migrazione-applicata`: apply the migration with the two commands above first, then add the label, then
merge. Vercel puts main online at once, and the code must not reach production before its tables do. Migrations
are additive and idempotent, so the old code runs on the new schema without harm.

## Demo data

Two seeds, run by hand with the application's `DATABASE_URL`, both idempotent. Nothing runs them on a deploy. Each makes
its own made-up organization and never touches a customer's; `--owner=<email>` lets someone who already signed up open it.

| Command | What it makes |
|---|---|
| `pnpm --filter @cpq-platform/services seed:demo` | «Azienda demo»: one published product for each industry pack, «Finestra / portafinestra» and «Pergola bioclimatica PB-300» |
| `pnpm --filter @cpq-platform/services seed:valbrina` | «Valbrina Serramenti», the company behind the demo site, with the window on its widget |

A new industry pack needs its demo product in `packages/services/scripts/demo-catalogue.ts`: a test fails without it.

## Deployments

Only `main` is deployed. `git.deploymentEnabled` in `apps/web/vercel.json` turns every other branch off (`**`, because
`*` does not match the slash in `claude/...`), so a push to a pull request creates no preview and takes nothing from the
free plan's 100 deployments a day. No CI check depends on a preview. A branch reads its own copy of the file: one opened
before this change keeps its previews until `main` is merged into it.

To turn previews on again, delete the `git` block. For a single branch, add its name with `true` (`"claude/my-branch": true`):
one matching `true` is enough.

On `main`, `scripts/vercel-ignore.sh` runs before each build. A push that only changes documents, the roadmap, `.workflow`,
CI, scripts or tests stops there; anything else builds. A build stopped this way saves time but still counts towards the
100 a day ([Vercel docs](https://vercel.com/docs/project-configuration/project-settings#ignored-build-step)). When the
limit is reached Vercel refuses the deployment and does not try again: the next one that goes through brings everything
on `main` online.

## Public forms (F6.8.15)

The demo and contact forms and the widget's request are checked by [Vercel BotID](https://vercel.com/docs/botid), level
**Basic**, free on every plan. The level is written in `apps/web/lib/site/person-check.ts`, so the project's setting in
Vercel cannot turn on Deep Analysis, which is paid. No key or variable to set; it runs only on Vercel, and a check that
cannot answer lets the request through. A new public form adds its page to `personCheckPaths` and calls `isProgram()`:
without the first, every request from it is refused.

Limits an hour, in the `rate_limit` table: widget 5 per email, 20 per address and 100 per organization
(`packages/services/src/widget.ts`); demo and contact 5 per address and 60 in all (`request-limits.ts`). Where to look:
Vercel → Firewall → Traffic → BotID, and in Logs `public form refused`, `person check failed`, `widget request over the
limit`.

## Observability (F2.8)

| What | Where it lives | Where to read it |
|---|---|---|
| Server errors | `apps/web/instrumentation.ts` (`onRequestError`), `lib/server/log.ts` | Vercel → Logs, level `error`: one JSON line per error, with request id, method, route pattern and the error masked (no emails, tokens or query strings) |
| Browser errors | `components/observability/client-error-reporter.tsx` → `POST /api/client-errors` | Vercel → Logs, level `error`, message `browser error`: the error's name, masked message and first stack frames, the page as a pattern (ids out, no query or hash); at most five per page load |
| Structured logs | `lib/server/log.ts` | Vercel → Logs |
| Traces | `instrumentation.ts` (`@vercel/otel`), `traced()` in `packages/services/src/trace.ts` | Next's spans for every request plus `engine.run` around every evaluation and price, and the API's request id, organization and key on the request span. Collected only with a Vercel trace drain or observability integration, or with `OTEL_EXPORTER_OTLP_ENDPOINT` set; otherwise dropped |
| Health | `GET /api/health` | 200 `{status:"ok"}` when the database replies, 503 when it does not |
| Uptime check | `.github/workflows/uptime.yml` | every 15 minutes on production's address (the repository variable `UPTIME_URL` overrides it, for a custom domain); a failed run is the alert, emailed by GitHub |

Span attributes carry ids, counts and outcomes, never personal data; a span's exception keeps the error's name, not its
message.

## Lessons

- The first deployment of a new Vercel project is always a production one, even from a pull request branch.
- The Neon integration hands out the owner's connection string: never connect it to `production` or `preview`,
  or it would replace the `app_user` one and bypass RLS.

## Open

- Migrations are not automated: a deploy that needs a new table fails until they are run.
- Vercel Hobby is for non-commercial use: move to Pro before real customers.
- Previews share one database, so two pull requests with conflicting migrations get in each other's way.
- DPA and transfer basis of Vercel and Neon are to be verified (`docs/compliance/subprocessors.md`).
