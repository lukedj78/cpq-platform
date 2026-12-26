# Threat model

Roadmap: F0.6.1 (this document), F0.6.2 (each threat linked to its mitigation task).
Reviewed: 2026-12-24. Review again when a new way into the platform is added (a channel, an integration, a role), and
before R1 goes public (F6.6.5, app-security).

This document names the platform's assets, who could attack them, and for each threat the mitigation and the roadmap
task that owns it. It records what is designed and built. Findings from reviews and tests are tracked privately, not
here.

## Assets

| Asset | Why it matters |
| --- | --- |
| Product models, drafts and published versions | A tenant's know-how; a wrong published version gives wrong configurations and prices. |
| Price lists and quotes | Commercially sensitive; a changed price reaches customers. |
| Customers' configurations and requests | Personal data of the tenant's customers (GDPR). |
| Accounts, sessions, passkeys, invitations | The way into a tenant. |
| API keys, webhook secrets, organizations' own AI keys | Credentials that act for a tenant or bill it. |
| Audit log | The evidence of who changed what. |
| The engine's determinism | Same inputs and model version give the same result: quotes rely on it (ADR 0012). |

## Actors

- **Another tenant's member**: signed in, trying to read or change data outside their organization.
- **A member above their role**: e.g. a viewer trying to publish or change prices.
- **An anonymous visitor**: the public site, the embedded configurator (widget), the sign-in pages.
- **An API or MCP client**: holds a key, possibly leaked or with a narrower scope than it tries to use.
- **Hostile text**: names, notes, documents and imported packs that try to steer eve or another agent.
- **A compromised dependency or CI step**: the software supply chain.
- **An operator of the platform**: support access to a tenant.

## Threats and mitigations

| # | Threat | Mitigation | Evidence | Task |
| --- | --- | --- | --- | --- |
| T1 | A member reads or changes another tenant's data | Every query goes through a tenant-scoped data layer; Postgres RLS (`ENABLE` + `FORCE`) on every tenant table as a second line; the app's role cannot bypass RLS | ADR 0005; `packages/db/test/rls.test.ts`; cross-tenant service tests | F2.3 |
| T2 | A member acts above their role | Every service checks the caller's permission (`assertCan`) before it changes anything; capabilities per tenant | `packages/services/src/context.ts`; services tests | F2.2, F2.10 |
| T3 | Account takeover through guessed or stolen passwords | No passwords: passkeys and single-use email codes that expire, with attempt limits | ADR 0013 | F2.2 |
| T4 | A leaked API key reads or writes everything | Keys are stored as hashes, carry scopes, and an MCP server lists only the tools a key's scopes allow; keys can be revoked | `packages/services/src/api-keys.ts`; `packages/mcp/src/server.ts` | F6.3 |
| T5 | Forged webhook deliveries to a tenant's endpoint | Deliveries are signed (Standard Webhooks, HMAC-SHA256) with a per-endpoint secret | `packages/services/src/webhooks.ts` | F6.4 |
| T6 | The embedded configurator is framed by an unknown site | `frame-ancestors` limited to the sites the organization lists | `apps/web/proxy.ts` | F6.8 |
| T7 | Request floods on sign-in and the API | Rate limits answer 429 with a wait | `apps/web/lib/server/api.ts`; auth limits | F2.2, F6.3 |
| T8 | Hostile text steers eve into changing or publishing a model | eve's tools answer inside fences that neutralise turn markers; an uploaded document's passages are kept without what a reader cannot see (lookalikes, hidden marks, chat tokens) and reach eve in their own fence, which its instructions name as data; eve has no tool that publishes; every change waits for a person's approval; a changed draft goes back to review | `apps/web/test/eve-hostile.test.ts`; `apps/web/test/eve-agent.test.ts`; `packages/services/test/passages.test.ts`; ADR 0012 | F4.2.4, F4.6, F4.12 |
| T9 | eve's output changes a price or a configuration result | eve only proposes commands; the deterministic engine decides and shows the effect before the person says yes | ADR 0012; `packages/services/test/eve.test.ts` | F4.12 |
| T10 | An organization's own AI key leaks from the database | Encrypted at rest (AES-256-GCM) with a key that lives only in the server's environment, bound to its organization | `packages/services/src/secret-box.ts` | F4.1.4 |
| T11 | A runaway or abused conversation runs up a bill | A per-session token limit; a failing own key never falls back to the platform's paid model; usage is recorded per organization | `apps/web/agent/agent.ts`; `apps/web/agent/lib/model.ts` | F4.1.4, F4.1.5 |
| T12 | Changes leave no trace, or the trace is edited | Every change writes an audit entry in the same transaction; the app's role cannot update or delete audit rows | `packages/services/src/audit.ts` | F2.5 |
| T13 | A malicious imported pack runs code | Packs are data (models, templates, tables), never code; they are validated before install | ADR 0011, ADR 0017 | F1.9 |
| T14 | A compromised package or CI step | Install scripts refused unless listed; a day's wait on new releases; dependency advisories checked on every change and weekly; workflow tokens read-only | `pnpm-workspace.yaml`; `.github/workflows/dependencies.yml` | F7.6.4, F7.6.5 |
| T15 | A schema change reaches production before its migration | The migration guard blocks a pull request with a new migration until it is applied | `.github/workflows/migration-guard.yml` | F2.3, F6.6.6 |
| T16 | Customers' personal data stored outside the EU or kept longer than needed | EU data residency and listed sub-processors now; retention, export and deletion with the data lifecycle | ADR 0006; `docs/compliance/subprocessors.md` | F2.3, F2.9 |
| T17 | Operator access to a tenant is misused | Support access is recorded and the tenant is told by email | platform register (P8) and support access email (M15) | F2.12 |
| T18 | Programs flood the public forms and the widget with requests | Vercel BotID (Basic) refuses what is not a browser; requests an hour are limited per email, per address and per organization, counted in the database | `apps/web/lib/server/person.ts`; `packages/services/src/request-limits.ts` | F6.8.15 |

## Beyond R1

Encryption of further sensitive fields, secret rotation and a penetration test are planned for R3 (F7.6.1, F7.6.2,
F7.6.3). The release checks before R1 goes public are F6.6.1 to F6.6.5.
