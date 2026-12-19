# Screen inventory — CPQ Platform (R1, R2, R3)

Source: `.workflow/PRD.md` (US-1…US-8, R1 scope), `roadmap/roadmap_data.py` (R2 and R3 features), `.workflow/tasks.md`, `.workflow/DESIGN.md`.

The inventory covers the whole roadmap so that navigation and layout are designed once for the full product. Every row carries its release. R1 rows map to PRD stories; R2 and R3 rows map to roadmap features (`Fx.y`), because the PRD only covers R1. When the PRD for R2 is written, those rows get their stories.

Roles R1: `visitor`, `owner`, `modeler`, `sales`, `end-customer` (website widget), `developer`.
Platform role from R1: `platform-owner` (operates the platform, console P). Roles added in R2: `admin`, `sales-manager`, `viewer`. In R2 `modeler` splits into product engineer and AI modeler; same screens, different permissions.
States: `L` loading, `E` empty, `Er` error, `S` success.

## Navigation map (all releases)

The app shell is a left sidebar with groups. Items of later releases have their place from R1, hidden until the release ships or the Capability is on (never shown as disabled teasers).

| Group | Items | Release |
|---|---|---|
| Workspace switcher (top of sidebar) | organization; workspace from R2 | R1 / R2 |
| Home | Dashboard | R1 |
| Catalog | Products, Data tables; Families from R2 | R1 / R2 |
| Sales | Configure, Configurations, Quotes, Customers, Website requests; Approvals from R2 | R1 / R2 |
| Knowledge | Sources and search, consistency reports | R2 |
| Governance | Reviews; approval rules, policies from R2; compliance from R3 | R1 / R2 / R3 |
| Integrations | API keys, webhooks, widget (R1, under Settings); Integration Studio, events, plugins, MCP from R2; connectors R3 | R1 / R2 / R3 |
| Analytics | Product analytics R2; organization and AI costs R3 | R2 / R3 |
| Settings | Organization, members, Capabilities, audit; roles, workspaces, data, AI from R2; SSO, plan, usage, security from R3 | R1 / R2 / R3 |
| Platform console (separate shell, platform-owner only) | Tenants, packs, support access; status from R2 | R1 / R2 |
| eve | Side panel available in Catalog, Knowledge and Sales | R1 (+R2 in Sales) |

## A — Public site

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| A1 | Home: what it does, how eve builds the configurator, widget on your site, request a demo | `/` | visitor | R1 | US-4, US-7 | — | — |
| A2 | Request a demo | `/demo` | visitor | R1 | US-1 | — | Er, S |
| A3 | Privacy and terms | `/legal/privacy`, `/legal/terms` | visitor | R1 | US-1 | F2.9 | — |
| A4 | Developer documentation: API, SDK, engine on npm, MCP | `/docs` | visitor, developer | R2 | — | F6.7 | — |
| A5 | Pricing and plans | `/pricing` | visitor | R3 | — | F7.2 | — |

## B — Authentication and onboarding

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| B1 | Sign in: passkey or email code (no passwords) | `/sign-in` | visitor | R1 | US-1 | F2.2 | Er |
| B2 | Sign up (name, email, terms; then code) | `/sign-up` | visitor | R1 | US-1 | F2.2 | Er |
| B3 | Email code (OTP) | `/sign-in/code` | visitor | R1 | US-1 | F2.2 | Er |
| B4 | Accept invitation | `/invite/[token]` | visitor | R1 | US-1 | F2.2 | Er |
| B5 | Create organization (first run) | `/onboarding` | owner | R1 | US-1 | F2.2 | Er |
| B6 | Sign in with company SSO | `/sign-in/sso` | visitor | R3 | — | F2.2 | Er |
| B7 | Choose a plan (self-service sign-up) | `/onboarding/plan` | owner | R3 | — | F7.2 | Er |
| B8 | Create a passkey (after first sign-in) | `/onboarding/passkey` | owner, modeler, sales | R1 | US-1 | F2.2 | — |

## C — Organization and administration

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| C1 | Dashboard: products, drafts in review, recent quotes and requests; usage and activity from R2 | `/app` | owner, modeler, sales | R1 (+R2) | US-1 | F2.6 | L, E |
| C2 | Members and roles | `/app/settings/members` | owner | R1 | US-1 | F2.2 | L, E |
| C3 | Invite member | dialog | owner | R1 | US-1 | F2.2 | Er, S |
| C4 | Capabilities of the organization | `/app/settings/capabilities` | owner | R1 | US-1 | F2.10 | L |
| C5 | API keys and scopes (moves into Integration Studio in R2) | `/app/settings/api-keys` | owner | R1 | US-8 | F6.1 | L, E |
| C6 | Webhooks and deliveries (moves into Integration Studio in R2) | `/app/settings/webhooks` | owner | R1 | US-8 | F6.4 | L, E, Er |
| C7 | Audit log | `/app/settings/audit` | owner | R1 | US-1, US-5 | F2.5 | L, E |
| C8 | Website widget settings and embed code | `/app/settings/widget` | owner | R1 | US-7 | F6.8 | L |
| C9 | Organization settings | `/app/settings` | owner | R1 | US-1 | F2.2 | L |
| C10 | Profile and language | `/app/profile` | owner, modeler, sales | R1 | US-1 | F2.2 | — |
| C11 | Roles and granular permissions per resource | `/app/settings/roles` | admin | R2 | — | F2.2, F2.4 | L, Er |
| C12 | Workspaces and their products | `/app/settings/workspaces` | admin | R2 | — | F2.7 | L, E |
| C13 | Data: backup, retention, export, delete organization | `/app/settings/data` | owner | R2 | — | F2.9 | L, Er, S |
| C14 | AI settings: provider, own key (BYOK), data policy | `/app/settings/ai` | owner | R2 | — | F4.1 | L, Er |
| C15 | Widget theme: colors, fonts, public price, checkout | `/app/settings/widget/theme` | owner | R2 | — | F6.8 | L |
| C16 | SSO (SAML / OIDC) | `/app/settings/sso` | owner | R3 | — | F2.2 | L, Er, S |
| C17 | Plan and billing | `/app/settings/billing` | owner | R3 | — | F7.2, F2.10 | L, Er |
| C18 | Usage and plan limits | `/app/settings/usage` | owner | R3 | — | F7.1 | L |
| C19 | Security: encryption, secret rotation | `/app/settings/security` | owner | R3 | — | F7.6 | L, Er |
| C20 | Industry packs installed and available | `/app/settings/packs` | owner | R1 | US-2 | F1.9 | — |

## D — Product modeling

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| D1 | Products | `/app/products` | modeler, sales | R1 | US-2 | F3.1 | L, E |
| D2 | Product overview: versions, state, draft | `/app/products/[id]` | modeler | R1 | US-2, US-3 | F3.1 | L |
| D3 | Visual editor (React Flow): Modules, attributes, Rules, Constraints | `/app/products/[id]/editor` | modeler | R1 | US-2, US-5 | F3.7 | L, E, Er |
| D4 | Node properties panel | panel | modeler | R1 | US-2 | F3.7 | Er |
| D5 | Attribute and options editor; advanced types from R2 | panel | modeler | R1 (+R2) | US-2 | F3.2, F1.1 | Er |
| D6 | Rule / Constraint condition builder; temporal rules from R2 | panel | modeler | R1 (+R2) | US-2 | F3.2, F1.3 | Er |
| D7 | Formula editor with diagnostics | panel | modeler | R1 | US-2 | F3.2 | Er |
| D8 | Price list editor | `/app/products/[id]/pricing` | modeler | R1 | US-2, US-6 | F5.1 | L, E, Er |
| D9 | Draft changes and submit for review | `/app/products/[id]/draft` | modeler | R1 | US-3, US-5 | F1.8 | E |
| D10 | Review and approve a version (diff) | `/app/products/[id]/review/[version]` | owner, modeler | R1 | US-3 | F3.5 | L |
| D11 | Version history | `/app/products/[id]/versions` | modeler | R1 | US-3 | F1.7 | L |
| D12 | Product families and variants | `/app/families/[id]` | modeler | R2 | — | F1.1 | L, E |
| D13 | Migrate configurations to a new version | `/app/products/[id]/versions/[version]/migrate` | modeler | R2 | — | F1.7 | L, Er, S |
| D14 | Roll back to a previous version | dialog | owner | R2 | — | F3.5 | Er, S |
| D15 | Costs and margins | `/app/products/[id]/costs` | modeler | R2 | — | F5.4 | L, E, Er |
| D16 | Bill of materials mapping | `/app/products/[id]/bom` | modeler | R2 | — | F5.5 | L, E |
| D17 | Lead times and logistics | `/app/products/[id]/logistics` | modeler | R2 | — | F5.6 | L, E |
| D18 | Data tables | `/app/tables` | modeler | R1 | US-2 | F1.1 | E |
| D19 | Import a data table from Excel | `/app/tables/import` | modeler | R1 | US-2 | F1.1 | Er |
| D20 | 2D drawing schema and preview | `/app/products/[id]/drawing` | modeler | R1 | US-2, US-6 | F3.8 | — |
| D21 | New product: from pack template, eve, copy, blank | dialog | modeler | R1 | US-2, US-4 | F1.9 | — |

## E — Test studio

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| E1 | Test cases | `/app/products/[id]/tests` | modeler | R1 | US-3 | F3.3 | L, E |
| E2 | Test case editor | panel | modeler | R1 | US-3 | F3.3 | Er |
| E3 | Test run report | `/app/products/[id]/tests/runs/[run]` | modeler | R1 | US-3 | F3.3 | L, Er, S |
| E4 | Simulate a configuration | `/app/products/[id]/simulate` | modeler | R1 | US-3, US-6 | F3.3, F3.4 | L |

## F — eve (AI modeling and knowledge)

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| F1 | eve panel: interview and conversation | panel | modeler | R1 | US-4, US-5 | F4.12 | L, E, Er |
| F2 | Upload documents (price lists, spec sheets) | dialog | modeler | R1 | US-4 | F4.2 | L, Er, S |
| F3 | AI draft review with sources (accept, edit, reject) | `/app/products/[id]/ai-review` | modeler | R1 | US-4 | F4.5 | L, E |
| F4 | Open questions from eve | panel | modeler | R1 | US-4 | F4.7 | E |
| F5 | eve change proposal (before it reaches the draft) | overlay | modeler | R1 | US-5 | F4.12 | — |
| F6 | Consistency report: contradictions and gaps between sources | `/app/knowledge/consistency` | modeler | R2 | — | F4.8 | L, E |
| F7 | Knowledge: sources and search with citations | `/app/knowledge` | modeler, sales | R2 | — | F4.10 | L, E |
| F8 | Maintenance proposals: a source changed, eve proposes a new draft | `/app/products/[id]/maintenance` | modeler | R3 | — | F4.11 | L, E |

## G — Sales

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| G1 | Configurations | `/app/configurations` | sales | R1 | US-6 | F3.4 | L, E |
| G2 | Configurator: choices, allowed values, live price | `/app/configure/[product]` | sales | R1 | US-6 | F3.4, F5.1 | L, Er |
| G3 | Why is this unavailable (explanation) | overlay | sales | R1 | US-6 | F1.5 | — |
| G4 | Quote preview and PDF; margin, BOM and delivery date from R2 | `/app/quotes/[id]` | sales | R1 (+R2) | US-6 | F5.2 | L |
| G5 | Quotes | `/app/quotes` | sales | R1 | US-6 | F5.2 | L, E |
| G6 | Customers | `/app/customers` | sales | R1 | US-6 | F5.3 | L, E |
| G7 | Customer detail and price list; commercial terms from R2 | `/app/customers/[id]` | sales | R1 (+R2) | US-6 | F5.3 | L |
| G8 | Quote requests from the website | `/app/requests` | sales | R1 | US-7 | F6.8 | L, E |
| G9 | Configuration assistant: configure by talking to eve | panel | sales | R2 | — | F4.9 | L, Er |
| G10 | Fix my configuration: minimal repair and valid alternatives | overlay | sales | R2 | — | F1.4 | L, E |
| G11 | Quote approvals inbox | `/app/approvals` | sales-manager | R2 | — | F5.7 | L, E |
| G12 | Request approval for a discount | dialog | sales | R2 | — | F5.7 | Er, S |

## H — Website widget (on the customer's site)

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| H1 | Widget configurator; public price from R2 | `/embed/[org]/[product]` | end-customer | R1 (+R2) | US-7 | F6.8 | L, Er |
| H2 | Quote request form | `/embed/[org]/[product]/request` | end-customer | R1 | US-7 | F6.8 | Er |
| H3 | Request sent | `/embed/[org]/[product]/sent` | end-customer | R1 | US-7 | F6.8 | S |
| H4 | Checkout | `/embed/[org]/[product]/checkout` | end-customer | R2 | — | F6.8 | Er |
| H5 | Order confirmed | `/embed/[org]/[product]/confirmed` | end-customer | R2 | — | F6.8 | S |

## I — Developers

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| I1 | SDK example app: configure and quote via the SDK | `examples/sdk-app` `/` | developer | R1 | US-8 | F6.2 | L, Er |

## J — Integration Studio

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| J1 | Integrations overview: API, SDK, MCP, webhooks, connectors | `/app/integrations` | admin | R2 | — | F3.6 | L |
| J2 | MCP access: clients, tools, knowledge tools | `/app/integrations/mcp` | admin | R2 | — | F6.3 | L, E |
| J3 | Events and subscriptions | `/app/integrations/events` | admin | R2 | — | F6.9 | L, E |
| J4 | Plugins | `/app/integrations/plugins` | admin | R2 | — | F6.9 | L, E, Er |
| J5 | Connectors catalog: ERP, CRM, PIM | `/app/integrations/connectors` | admin | R3 | — | F6.10 | L, E |
| J6 | Connector setup and field mapping | `/app/integrations/connectors/[id]` | admin | R3 | — | F6.10 | L, Er, S |

## K — Governance

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| K1 | Governance Studio: reviews, deprecations, policies | `/app/governance` | owner, admin | R2 | — | F3.5 | L, E |
| K2 | Commercial approval rules (discount and margin thresholds) | `/app/governance/approval-rules` | admin | R2 | — | F5.7, F5.4 | L, E, Er |
| K3 | Multi-step approval flows | `/app/governance/flows` | admin | R3 | — | F7.4 | L, E, Er |
| K4 | Compliance reports | `/app/governance/compliance` | owner | R3 | — | F7.4 | L, E |

## L — Analytics

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| L1 | Product analytics: most violated rules, configuration time, SDK and MCP use | `/app/analytics` | owner, sales-manager | R2 | — | F7.3 | L, E |
| L2 | Organization analytics and AI costs | `/app/analytics/organization` | owner | R3 | — | F7.3 | L, E |

## P — Platform console (platform owner)

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| P1 | Tenants | `/platform/tenants` | platform-owner | R1 | US-9 | F2.12 | L, E |
| P2 | Tenant detail: Capabilities, limits, members, packs | `/platform/tenants/[id]` | platform-owner | R1 (+R3) | US-9 | F2.12, F2.10 | L, Er |
| P3 | New tenant with owner invitation | `/platform/tenants/new` | platform-owner | R1 | US-9 | F2.12 | Er |
| P4 | Support access log (time-boxed, with reason) | `/platform/support` | platform-owner | R1 | US-9 | F2.12 | E |
| P5 | Platform status and incidents | `/platform/status` | platform-owner | R2 | — | F2.12 | — |
| P6 | Industry packs catalogue | `/platform/packs` | platform-owner | R1 | US-9 | F1.9 | E |

## Z — System

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| Z1 | Not found | `/404` | visitor, owner, modeler, sales | R1 | US-1 | F2.1 | — |
| Z2 | Error | `error` | visitor, owner, modeler, sales | R1 | US-1 | F2.1 | — |
| Z3 | No permission / Capability not active | `/app/*` | owner, modeler, sales | R1 | US-1 | F2.10 | — |
| Z4 | Plan limit reached | `/app/*` | owner, modeler, sales | R3 | — | F7.1 | — |
| Z5 | Scheduled maintenance | `/maintenance` | visitor, owner, modeler, sales | R1 | US-1 | F2.1 | — |
| Z6 | Offline | client | owner, modeler, sales | R1 | US-1 | F2.1 | — |
| Z7 | Expired link or code (410) | `/expired` | visitor | R1 | US-1 | F2.2 | — |
| Z8 | Too many requests (429) | `/rate-limited` | visitor, developer | R1 | US-1, US-8 | F2.1 | — |

## M — Email (React Email + Tailwind, sent with Resend)

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| M1 | Sign-in code (OTP), with dev-redirect banner variant | email | visitor | R1 | US-1 | F2.2 | — |
| M2 | Team invitation | email | visitor | R1 | US-1 | F2.2 | — |
| M3 | Quote to customer | email | end-customer | R1 | US-6 | F5.2 | — |
| M4 | New website request (to sales) | email | sales | R1 | US-7 | F6.8 | — |
| M5 | Review to approve | email | owner | R1 | US-3 | F3.5 | — |
| M6 | Version published | email | modeler | R1 | US-3 | F3.5 | — |
| M7 | Webhook failing | email | owner | R1 | US-8 | F6.4 | — |
| M8 | Website request confirmation (to end customer) | email | end-customer | R1 | US-7 | F6.8 | — |
| M9 | eve draft ready | email | modeler | R1 | US-4 | F4.5 | — |
| M10 | Tenant welcome | email | owner | R1 | US-9 | F2.12 | — |

## Gaps found while mapping

The public site (A1, A2) has no feature in the roadmap. Proposal: add a task "Public site and demo request" under F6.6 (R1 release).

## Not screens

These roadmap items have no screen of their own: engine runtime on npm (F6.7, documented in A4), SDK generated types (F6.2), event bus internals (F6.9), self-hosted distribution (F7.5, documented outside the app), penetration tests (F7.6).
