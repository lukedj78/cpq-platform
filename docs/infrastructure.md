# Infrastructure

What exists outside the repository, where it runs and how to operate it. Names and ids only, never values.

| What | Name | Region | Notes |
|---|---|---|---|
| Vercel project | `cpq-platform` (team `luca-di-gerlandos-projects`, Hobby) | functions `fra1` | root directory `apps/web`, Node 24, production branch `main`, a preview for every pull request |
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

## Deployments

`apps/web/vercel.json` runs `scripts/vercel-ignore.sh` before each build. A push that only changes documents, the
roadmap, `.workflow`, CI, scripts or tests skips the deployment; anything else builds, production from `main`
included. The free plan allows 100 deployments a day, and no CI check depends on a preview.

## Lessons

- The first deployment of a new Vercel project is always a production one, even from a pull request branch.
- The Neon integration hands out the owner's connection string: never connect it to `production` or `preview`,
  or it would replace the `app_user` one and bypass RLS.

## Open

- Migrations are not automated: a deploy that needs a new table fails until they are run.
- Vercel Hobby is for non-commercial use: move to Pro before real customers.
- Previews share one database, so two pull requests with conflicting migrations get in each other's way.
- DPA and transfer basis of Vercel and Neon are to be verified (`docs/compliance/subprocessors.md`).
