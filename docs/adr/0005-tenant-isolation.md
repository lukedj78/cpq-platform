# ADR 0005 — Tenant isolation: application scope plus Postgres RLS

- Status: Accepted (2026-12-19, confirmed at scaffold)
- Roadmap: F0.3.5, F2.3

## Problem
Multi-tenancy must be real and verified server-side; isolation can never rely on the frontend.

## Alternatives
1. `organization_id` on every table, enforced in one data-access layer.
2. Postgres Row-Level Security with a per-request tenant setting.
3. Database per tenant (Neon branches/projects).

## Proposal
1 + 2: every query goes through a data-access layer that requires an organization scope; RLS policies on the same column are a second line of defence. Option 3 is reserved for R3 dedicated deployments.

## Verification
Cross-tenant tests on every Server Action, route handler and MCP tool (F2.3.4).

## Spike note (F0.4, 2026-12-19)
The engine spike confirms the precondition of this proposal: the engine is pure and tenant-agnostic (no organization id, no I/O), so isolation lives entirely in the data-access layer and RLS. The proposal itself (RLS cost, migrations) can only be confirmed at scaffold; status unchanged.

## Trade-offs
RLS adds connection-setup cost and migration complexity; to measure during the scaffold.

## Confirmed at scaffold (2026-12-19)

- The tenant is the Better Auth **organization**. Every tenant table carries `organization_id`; `withTenant()` in `packages/db` sets `app.organization` with `set_config(..., true)`, local to the transaction, so a pooled connection never carries a tenant into the next request.
- RLS policies (`USING` and `WITH CHECK` on `app.organization`) with `ENABLE` + `FORCE`, written in the same migration as the table. Outside `withTenant` a tenant table returns zero rows.
- The app connects as `app_user` (member of `app_rls`: `NOSUPERUSER NOBYPASSRLS`); migrations run as the owner. The login role and its password are created outside the repository (`packages/db/scripts/create-app-login.sql`).
- Driver: the standard `pg` driver on Neon (EU), not the Neon serverless driver, so the same code runs on any Postgres.
- Auth tables (`user`, `session`, `account`, `verification`, `passkey`, `organization`, `member`, `invitation`) are read by Better Auth before a tenant is known and stay outside RLS, reachable only through `packages/auth`.
- Evidence: `packages/db/test/rls.test.ts` on PGlite as `app_rls` (no rows without a tenant, no cross-tenant read, update, delete, insert or move, no leak after the transaction); on a local Postgres 16 as `app_user`: `rolsuper=f`, `rolbypassrls=f`, `relforcerowsecurity=t`, zero rows without a tenant.
- Not yet measured: RLS connection overhead on Neon in production.
