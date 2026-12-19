# ADR 0005 — Tenant isolation: application scope plus Postgres RLS

- Status: Proposed (to confirm at scaffold)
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
