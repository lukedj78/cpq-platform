# Screen inventory — CPQ Platform (R1, R2, R3)

Source: `.workflow/PRD.md` (US-1…US-8, R1 scope), `roadmap/roadmap_data.py` (R2 and R3 features), `.workflow/tasks.md`, `.workflow/DESIGN.md`.

The inventory covers the whole roadmap so that navigation and layout are designed once for the full product. Every row carries its release. R1 rows map to PRD stories; R2 and R3 rows map to roadmap features (`Fx.y`), because the PRD only covers R1. When the PRD for R2 is written, those rows get their stories.

Roles R1: `visitor`, `owner`, `modeler`, `sales`, `end-customer` (website widget), `developer`.
Platform role from R1: `platform-owner` (operates the platform, console P). Roles added in R2: `admin`, `sales-manager`, `viewer`, `dealer` (user of a linked dealer organization). In R2 `modeler` splits into product engineer and AI modeler; same screens, different permissions.
States: `L` loading, `E` empty, `Er` error, `S` success.

Coverage rule: every page, tab, sub-page, panel, dialog, drawer, alert dialog and email of R1, R2 and R3 is a row, drawn at the same level of detail whatever its release. Every row is drawn on desktop and phone, with its listed states.

Mobile rule (see DESIGN.md): on phone a dialog becomes a drawer that slides up from the bottom; an alert dialog (confirm, destructive, irreversible) stays a centered dialog. Side panels and sheets become full-height drawers.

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
| Settings | Organization, members, Capabilities, audit; brand and domain (white label), roles, workspaces, data, AI from R2; SSO, plan, usage, security from R3 | R1 / R2 / R3 |
| Platform console (separate shell, platform roles only) | Tenants, users, packs, support access, operators, roles and permissions, settings; status from R2 | R1 / R2 |
| eve | Side panel available in Catalog, Knowledge and Sales | R1 (+R2 in Sales) |

## A — Public site

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| A1 | Home: what it does, how eve builds the configurator, widget on your site, request a demo | `/` | visitor | R1 | US-4, US-7 | — | — |
| A2 | Request a demo | `/demo` | visitor | R1 | US-1 | — | Er, S |
| A3 | Privacy, terms and cookies | `/legal/privacy`, `/legal/terms`, `/legal/cookies` | visitor | R1 | US-1 | F2.9 | — |
| A4 | Developer documentation: API, SDK, engine on npm, MCP | `/docs` | visitor, developer | R2 | — | F6.7 | — |
| A5 | Pricing and plans | `/pricing` | visitor | R3 | — | F7.2 | — |
| A6 | Product tour: engine, eve, editor, widget, API | `/product` | visitor | R1 | US-4, US-7 | F6.6 | — |
| A7 | Industry pages (one per pack: windows and doors, awnings and pergolas) | `/industries/[pack]` | visitor | R1 | US-2 | F1.9 | — |
| A8 | Live widget demo | `/demo/widget` | visitor | R1 | US-7 | F6.8 | L |
| A9 | Security, EU data residency and trust | `/trust` | visitor | R1 | US-1 | F2.3 | — |
| A10 | Contact | `/contact` | visitor | R1 | US-1 | F6.6 | Er, S |
| A11 | Cookie notice (technical cookies only: nothing to consent to) | overlay | visitor | R1 | US-1 | F2.9 | — |
| A12 | Changelog | `/changelog` | visitor | R2 | — | F6.6 | E |
| A13 | API reference (endpoint page) | `/docs/api/[endpoint]` | developer | R2 | — | F6.1 | — |
| A14 | SDK and engine-on-npm guides | `/docs/sdk` | developer | R2 | — | F6.2, F6.7 | — |
| A15 | MCP and agent skill guide | `/docs/mcp` | developer | R2 | — | F6.3, F6.5 | — |
| A16 | Public status page | `status.[domain]` | visitor | R2 | — | F2.8 | — |
| A17 | For software houses: SDK Platform | `/sdk-platform` | visitor | R3 | — | F7.2 | — |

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
| B9 | Recover access (lost passkey, new device) | `/sign-in/recover` | visitor | R1 | US-1 | F2.2 | Er, S |
| B10 | Choose organization (member of more than one) | `/select-org` | owner, modeler, sales | R1 | US-1 | F2.2 | — |
| B11 | Onboarding: choose an industry pack | `/onboarding/pack` | owner | R1 | US-2 | F1.9 | L |
| B12 | Onboarding: first product with eve | `/onboarding/first-product` | owner | R1 | US-4 | F4.7 | — |
| B13 | Getting started checklist | panel | owner | R1 | US-1 | F2.6 | — |
| B14 | Dealer invitation (linked organization) | `/invite/dealer/[token]` | visitor | R2 | — | F2.11 | Er |
| B15 | Authorize an agent (MCP OAuth consent) | `/oauth/consent` | owner, modeler, sales | R1 | US-1 | F6.3 | Er, S |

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
| C21 | Notifications | panel | owner, modeler, sales | R1 | US-1 | F2.6 | E |
| C22 | Notification preferences | `/app/profile/notifications` | owner, modeler, sales | R1 | US-1 | F2.6 | — |
| C23 | Command palette | overlay | owner, modeler, sales | R1 | US-1 | F2.6 | E |
| C24 | Search results | `/app/search` | owner, modeler, sales | R1 | US-1 | F2.6 | L, E |
| C25 | Member detail | `/app/settings/members/[id]` | owner | R1 | US-1 | F2.4 | — |
| C26 | Remove member | alert dialog | owner | R1 | US-1 | F2.4 | — |
| C27 | Transfer ownership | dialog | owner | R1 | US-1 | F2.4 | Er |
| C28 | Webhook delivery detail and retry | `/app/settings/webhooks/[id]` | owner, developer | R1 | US-8 | F6.4 | Er |
| C29 | Audit event detail | drawer | owner | R1 | US-1 | F2.5 | — |
| C30 | Industry pack detail and install | `/app/settings/packs/[id]` | owner | R1 | US-2 | F1.9 | L, S |
| C31 | Keyboard shortcuts | dialog | owner, modeler, sales | R1 | US-2 | F3.7 | — |
| C32 | Dealers (linked organizations) | `/app/settings/dealers` | owner, admin | R2 | — | F2.11 | L, E |
| C33 | Dealer detail: net price list, markup, branding | `/app/settings/dealers/[id]` | owner, admin | R2 | — | F2.11 | L |
| C34 | Delete organization | alert dialog | owner | R2 | — | F2.9 | Er |
| C35 | Invoices | `/app/settings/billing/invoices` | owner | R3 | — | F7.2 | L, E |
| C36 | Change plan | dialog | owner | R3 | — | F7.2 | Er, S |
| C37 | Dedicated deployment | `/app/settings/deployment` | owner | R3 | — | F7.5 | L |
| C38 | Organization brand (white label): logo, icon, colours, font, where it applies, live preview | `/app/settings/brand` | owner | R2 | — | F2.13 | Er |
| C39 | Custom domain with DNS verification | `/app/settings/domain` | owner | R2 | — | F2.13 | Er, S |
| C40 | Connected agents (MCP) and their revocation | `/app/settings/agents` | owner | R1 | US-1 | F6.3 | E, R |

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
| D43 | Configurators: one per product line, each from its Industry Pack; its archived ones (Ar) | `/app/configurators`, `/app/configurators/archived` | modeler | R1 | US-2 | F3.1, F1.9 | E, Ar |
| D44 | New configurator: name and Industry Pack | dialog | modeler | R1 | US-2 | F1.9 | — |
| D45 | Product with a newer version of its Industry Pack: notice and pack card | `/app/products/[id]?update` | modeler | R1 | US-2 | F1.9 | — |
| D46 | Update from the Industry Pack: three-way comparison, conflicts, new draft | `/app/products/[id]/update` | modeler | R1 | US-2, US-3 | F1.9 | B |
| D47 | Archive a configurator with products (what it holds, the widget's warning) or delete an empty one | dialog | modeler | R1 | US-2 | F3.9 | E |
| D22 | Product settings: name, code, archive (image, unit, rounding and channels later) | `/app/products/[id]/settings` | modeler | R1 | US-2 | F3.1 | — |
| D23 | Modules and attributes (list view) | `/app/products/[id]/modules` | modeler | R1 | US-2 | F3.1 | E |
| D24 | Rules and Constraints (list view) | `/app/products/[id]/rules` | modeler | R1 | US-2 | F3.2 | E |
| D25 | Live engine diagnostics | panel | modeler | R1 | US-2 | F3.2 | E |
| D26 | Compare two versions | `/app/products/[id]/versions/compare` | modeler, owner | R1 | US-3 | F1.7 | — |
| D27 | Publish a version | alert dialog | owner | R1 | US-3 | F3.5 | Er |
| D28 | Deprecate a version | dialog | owner | R1 | US-3 | F3.5 | — |
| D29 | Data table editor | `/app/tables/[id]` | modeler | R1 | US-2 | F1.1 | L, Er |
| D30 | Price lists | `/app/price-lists` | modeler, owner | R1 | US-6 | F5.1 | L, E |
| D31 | Price list detail: validity, currency, rounding | `/app/price-lists/[id]` | modeler, owner | R1 | US-6 | F5.1 | — |
| D32 | Discard draft | alert dialog | modeler | R1 | US-2 | F1.8 | — |
| D33 | Import or export a model (JSON) | dialog | modeler | R1 | US-2 | F1.1 | Er |
| D34 | Expression functions reference | drawer | modeler | R1 | US-2 | F1.2 | — |
| D35 | Product families | `/app/families` | modeler | R2 | — | F3.1 | L, E |
| D36 | Temporal rules: validity windows and promotions | panel | modeler | R2 | — | F1.3 | — |
| D37 | Visual Rule builder: AND/OR conditions as nodes, test values on every node | `/app/products/[id]/rules/[rule]` | modeler | R1 | US-2 | F3.7, F3.2 | E, Er |
| D38 | Dependency and conflict graph: cycles, conflicts, never-firing Rules from the engine | `/app/products/[id]/dependencies` | modeler | R1 | US-2, US-3 | F3.7, F1.4 | L, E, Er |
| D39 | Structure: Modules and the Capabilities they provide and require | `/app/products/[id]/structure` | modeler | R1 | US-2 | F3.7, F1.1, F1.9 | E, Er |
| D40 | Visual diff between versions on the graph | `/app/products/[id]/versions/compare?view=graph` | modeler, owner | R1 | US-3 | F3.7, F1.7 | L |
| D41 | eve proposals on the graph (violet, accept or reject, engine check) | `/app/products/[id]/editor?proposals` | modeler | R1 | US-4, US-5 | F3.7, F4.5, F4.12 | E, Er, S |
| D42 | Simulate a configuration on the graph: allowed and excluded values with the reason | `/app/products/[id]/simulate` | modeler | R1 | US-2, US-3 | F3.7, F1.6 | L, Er |

## E — Test studio

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| E1 | Test cases | `/app/products/[id]/tests` | modeler | R1 | US-3 | F3.3 | L, E |
| E2 | Test case editor | panel | modeler | R1 | US-3 | F3.3 | Er |
| E3 | Test run report | `/app/products/[id]/tests/runs/[run]` | modeler | R1 | US-3 | F3.3 | L, Er, S |
| E4 | Simulate a configuration | `/app/products/[id]/simulate` | modeler | R1 | US-3, US-6 | F3.3, F3.4 | L |
| E5 | Tests proposed by eve | panel | modeler | R1 | US-3 | F4.4 | L, E |
| E6 | Test run history | `/app/products/[id]/tests/runs` | modeler | R1 | US-3 | F3.3 | L, E |
| E7 | Rule coverage: rules never triggered by tests | `/app/products/[id]/tests/coverage` | modeler | R2 | — | F3.3 | L |
| E8 | Batch simulation from a CSV of configurations | `/app/products/[id]/simulate/batch` | modeler | R2 | — | F3.3 | L, Er |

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
| F9 | eve activity: jobs, drafts, proposals | `/app/eve` | modeler, owner | R1 | US-4, US-5 | F4.1 | L, E |
| F10 | Product sources (documents used) | `/app/products/[id]/sources` | modeler | R1 | US-4 | F4.2 | L, E |
| F11 | Document viewer with provenance highlights | `/app/sources/[id]` | modeler | R1 | US-4 | F4.2 | L, Er |
| F12 | Discovery interview (full page) | `/app/eve/interview/[id]` | modeler, owner | R1 | US-4 | F4.7 | L |
| F13 | Ingestion progress | panel | modeler | R1 | US-4 | F4.2 | Er, S |
| F14 | From customer document to quote positions | `/app/quotes/[id]/from-document` | sales | R2 | — | F4.13 | L, Er |
| F15 | eve settings for a product (sources, tone, limits) | `/app/products/[id]/eve` | modeler | R2 | — | F4.1 | — |
| F16 | eve's wiki: Markdown pages per tenant with `[[wikilinks]]`, sources, local graph and links to the model | `/app/knowledge/wiki/[page]` | modeler, sales | R2 | — | F4.10 | L, E |
| F17 | Edit and review a wiki page (eve's proposed edits, sentences without source) | `/app/knowledge/wiki/[page]/edit` | modeler | R2 | — | F4.10 | Er, S |
| F18 | Knowledge graph, Obsidian style (ui-agent Knowledge Graph): wiki pages, sources, tags and model elements | `/app/knowledge/graph` | modeler | R2 | — | F4.10 | L, E, Er, S |
| F19 | Hybrid search: vectors plus graph links, answer with path and citations | `/app/knowledge/search` | modeler, sales | R2 | — | F4.10 | L, E |

## G — Sales

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| G1 | Configurations | `/app/configurations` | sales | R1 | US-6 | F3.4 | L, E |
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
| G13 | Quote editor: positions and extra items | `/app/quotes/[id]/edit` | sales | R1 | US-6 | F5.2 | — |
| G14 | Open a configuration from its code | dialog | sales | R1 | US-6, US-7 | F3.4 | Er |
| G15 | Send quote | dialog | sales | R1 | US-6 | F5.2 | Er, S |
| G16 | Quote revisions | `/app/quotes/[id]/revisions` | sales | R1 | US-6 | F5.2 | — |
| G17 | New customer | dialog | sales | R1 | US-6 | F5.3 | Er |
| G18 | Choose a product to configure | `/app/configure` | sales | R1 | US-6 | F3.4 | L, E |
| G19 | Online quote for the end customer, with accept | `/q/[token]` | end-customer | R2 | — | F5.8 | Er, S |
| G20 | Orders | `/app/orders` | sales | R2 | — | F5.8 | L, E |
| G21 | Order detail and order confirmation | `/app/orders/[id]` | sales | R2 | — | F5.8 | L |
| G22 | Convert quote to order | dialog | sales | R2 | — | F5.8 | Er |
| G23 | Compact configurator | `/app/configure/[product]?mode=compact` | sales | R2 | — | F3.4 | L |
| G24 | Dealer portal home | `/dealer` | dealer | R2 | — | F2.11 | L, E |
| G25 | Dealer branded quote and markup | `/dealer/quotes/[id]` | dealer | R2 | — | F2.11 | — |
| G27 | Configurator: steps across the top, the product drawn on the left (3D with Babylon.js, ADR 0018, or the 2D drawing), choices with allowed values on the right, live price in the bottom bar; warns before a choice changes others | `/app/configure/[product]` | sales | R1 | US-6 | F3.4, F3.10, F5.1 | L, Er |

### Superseded boards

Kept for their history: G27 took their place on the page (Luca, 2026-12-21).

| Board | Screen | Was on |
|---|---|---|
| G2 | Configurator with the steps down the side and the 2D drawing | `/app/configure/[product]` |
| G26 | The same with the 3D view | `/app/configure/[product]` |

## H — Website widget (on the customer's site)

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| H1 | Widget configurator; public price from R2 | `/embed/[org]/[product]` | end-customer | R1 (+R2) | US-7 | F6.8 | L, Er |
| H2 | Quote request form | `/embed/[org]/[product]/request` | end-customer | R1 | US-7 | F6.8 | Er |
| H3 | Request sent | `/embed/[org]/[product]/sent` | end-customer | R1 | US-7 | F6.8 | S |
| H4 | Checkout | `/embed/[org]/[product]/checkout` | end-customer | R2 | — | F6.8 | Er |
| H5 | Order confirmed | `/embed/[org]/[product]/confirmed` | end-customer | R2 | — | F6.8 | S |
| H6 | Widget: why unavailable | drawer | end-customer | R1 | US-7 | F1.6 | — |
| H7 | Widget: resume from configuration code | dialog | end-customer | R1 | US-7 | F6.8 | Er |
| H8 | Widget unavailable (product not published or domain not allowed) | `/embed/*` | end-customer | R1 | US-7 | F6.8 | — |
| H9 | Widget: share configuration | dialog | end-customer | R1 | US-7 | F6.8 | S |
| H10 | Widget with the 3D view | `/embed/[org]/[product]` | end-customer | R1 | US-7 | F3.10, F6.8 | — |

## V — Demo site (a made-up customer that embeds the widget)

Valbrina Serramenti is an invented windows company (no real company found with this name). Its site is served by the app at `/demo/valbrina` (static pages in `apps/web/public/demo/valbrina`, chosen by Luca on 2026-12-20 so it is online with the app) and embeds the widget with the same snippet a real customer pastes (C8). It exists to try the integration as the end customer sees it; it is not part of the product. Approved by Luca on 2026-12-20, together with the public price switch in C8.

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| V1 | Demo site home: products to configure | demo site, home | end-customer | R1 | US-7 | F6.8 | — |
| V2 | Demo site product page with the widget (H1 with indicative price) | demo site, product page | end-customer | R1 | US-7 | F6.8 | L, Er |

## I — Developers

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| I1 | SDK example app: configure and quote via the SDK | `examples/sdk-app` | developer | R1 | US-8 | F6.2 | L, Er |
| I2 | SDK example app: quote result | `examples/sdk-app` `/quote` | developer | R1 | US-8 | F6.2 | Er |
| I3 | API request log | `/app/integrations/api/logs` | developer, admin | R2 | — | F6.1 | L, E |
| I4 | API key usage and scopes detail | `/app/integrations/api/keys/[id]` | developer, admin | R2 | — | F6.1 | — |

## J — Integration Studio

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| J1 | Integrations overview: API, SDK, MCP, webhooks, connectors | `/app/integrations` | admin | R2 | — | F3.6 | L |
| J2 | MCP access: clients, tools, knowledge tools | `/app/integrations/mcp` | admin | R2 | — | F6.3 | L, E |
| J3 | Events and subscriptions | `/app/integrations/events` | admin | R2 | — | F6.9 | L, E |
| J4 | Plugins | `/app/integrations/plugins` | admin | R2 | — | F6.9 | L, E, Er |
| J5 | Connectors catalog: ERP, CRM, PIM | `/app/integrations/connectors` | admin | R3 | — | F6.10 | L, E |
| J6 | Connector setup and field mapping | `/app/integrations/connectors/[id]` | admin | R3 | — | F6.10 | L, Er, S |
| J7 | API keys (Integration Studio) | `/app/integrations/api` | admin | R2 | — | F3.6 | L, E |
| J8 | Webhooks (Integration Studio) | `/app/integrations/webhooks` | admin | R2 | — | F3.6 | L, E |
| J9 | Plugin detail and configuration | `/app/integrations/plugins/[id]` | admin | R2 | — | F6.9 | Er |
| J10 | Connect an MCP client | dialog | admin | R2 | — | F6.3 | S |
| J11 | MCP action log | `/app/integrations/mcp/log` | admin | R2 | — | F6.3 | L, E |
| J12 | Connector sync log | `/app/integrations/connectors/[id]/sync` | admin | R3 | — | F6.10 | L, Er |

## K — Governance

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| K1 | Governance Studio: reviews, deprecations, policies | `/app/governance` | owner, admin | R2 | — | F3.5 | L, E |
| K2 | Commercial approval rules (discount and margin thresholds) | `/app/governance/approval-rules` | admin | R2 | — | F5.7, F5.4 | L, E, Er |
| K3 | Multi-step approval flows | `/app/governance/flows` | admin | R3 | — | F7.4 | L, E, Er |
| K4 | Compliance reports | `/app/governance/compliance` | owner | R3 | — | F7.4 | L, E |
| K5 | Reviews queue | `/app/reviews` | owner | R1 | US-3 | F3.5 | L, E |
| K6 | Policies (data, AI use, publishing) | `/app/governance/policies` | admin | R2 | — | F3.5 | E |
| K7 | Deprecations schedule | `/app/governance/deprecations` | admin | R2 | — | F3.5 | E |
| K8 | Approval flow editor (React Flow: steps, conditions, deadlines) | `/app/governance/flows/[id]` | admin | R3 | — | F7.4 | L, E, Er |
| K9 | Compliance report detail | `/app/governance/compliance/[id]` | owner | R3 | — | F7.4 | L |

## L — Analytics

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| L1 | Product analytics: most violated rules, configuration time, SDK and MCP use | `/app/analytics` | owner, sales-manager | R2 | — | F7.3 | L, E |
| L2 | Organization analytics and AI costs | `/app/analytics/organization` | owner | R3 | — | F7.3 | L, E |
| L3 | Rule detail analytics | `/app/analytics/rules/[id]` | owner, modeler | R2 | — | F7.3 | L |
| L4 | Widget funnel | `/app/analytics/widget` | owner, sales | R2 | — | F7.3 | L, E |
| L5 | Sales analytics: quotes, win rate, discounts | `/app/analytics/sales` | owner, sales-manager | R2 | — | F7.3 | L, E |

## P — Platform console (platform owner)

| ID | Screen | Route | Roles | Release | Stories | Features | States |
|---|---|---|---|---|---|---|---|
| P1 | Tenants | `/platform/tenants` | platform-owner | R1 | US-9 | F2.12 | L, E |
| P2 | Tenant detail: Capabilities, limits, members, packs | `/platform/tenants/[id]` | platform-owner | R1 (+R3) | US-9 | F2.12, F2.10 | L, Er |
| P3 | New tenant with owner invitation | `/platform/tenants/new` | platform-owner | R1 | US-9 | F2.12 | Er |
| P4 | Support access log (time-boxed, with reason) | `/platform/support` | platform-owner | R1 | US-9 | F2.12 | E |
| P5 | Platform status and incidents | `/platform/status` | platform-owner | R2 | — | F2.12 | — |
| P6 | Industry packs catalogue: packs loaded as data, last version, validation, tenants | `/platform/packs` | platform-owner | R1 | US-9 | F1.9 | L, E |
| P7 | AI evaluation: datasets, grounding, regressions | `/platform/ai-eval` | platform-owner | R1 | US-9 | F4.6 | L, Er |
| P8 | Platform audit log | `/platform/audit` | platform-owner | R1 | US-9 | F2.5 | E |
| P9 | Pack detail: products, versions, tenants, log | `/platform/packs/[id]` | platform-owner | R1 | US-9 | F1.9 | — |
| P10 | Platform operators | `/platform/operators` | platform-owner | R1 | US-9 | F2.4 | — |
| P11 | Suspend tenant | alert dialog | platform-owner | R1 | US-9 | F2.12 | — |
| P12 | Email outbox (Resend), with dev redirect | `/platform/email` | platform-owner | R1 | US-9 | F2.2 | E |
| P13 | Plans and default Capabilities | `/platform/plans` | platform-owner | R3 | — | F7.2 | — |
| P14 | Usage metering across tenants | `/platform/usage` | platform-owner | R3 | — | F7.1 | L |
| P15 | Dedicated deployments | `/platform/deployments` | platform-owner | R3 | — | F7.5 | E |
| P16 | Platform users: every user of every tenant, platform role, status | `/platform/users` | platform-owner | R1 | US-9 | F2.12 | L, E |
| P17 | User detail: tenants and roles, platform role, sign-in methods, active sessions | `/platform/users/[id]` | platform-owner | R1 | US-9 | F2.12 | — |
| P18 | Block user | alert dialog | platform-owner | R1 | US-9 | F2.12 | — |
| P19 | Sign in as a user (time-boxed, with reason, visible to the tenant) | dialog | platform-owner | R1 | US-9 | F2.12 | Er |
| P20 | Platform roles and permissions | `/platform/roles` | platform-owner | R1 | US-9 | F2.12, F2.4 | Er |
| P21 | Platform settings: general | `/platform/settings` | platform-owner | R1 | US-9 | F2.12 | L, S |
| P22 | Platform settings: sign-in and security | `/platform/settings/security` | platform-owner | R1 | US-9 | F2.12 | — |
| P23 | Platform settings: email | `/platform/settings/email` | platform-owner | R1 | US-9 | F2.12, F2.2 | Er |
| P24 | Platform settings: AI and eve | `/platform/settings/ai` | platform-owner | R1 | US-9 | F2.12, F4.1 | — |
| P25 | Platform settings: new tenant defaults | `/platform/settings/tenants` | platform-owner | R1 | US-9 | F2.12, F2.10 | — |
| P26 | Platform settings: maintenance and announcements | `/platform/settings/maintenance` | platform-owner | R1 | US-9 | F2.12 | — |
| P27 | Upload an industry pack (zip or folder of JSON), checks run on upload | dialog | platform-owner | R1 | US-9 | F1.9 | Er |
| P28 | Pack validation report: format, data coherence, engine, application | `/platform/packs/[id]/versions/[version]` | platform-owner | R1 | US-9 | F1.9 | S |
| P29 | Publish a pack version (immutable, warnings confirmed) | alert dialog | platform-owner | R1 | US-9 | F1.9 | — |
| P30 | Withdraw a pack version (tenant copies unchanged) | alert dialog | platform-owner | R1 | US-9 | F1.9 | — |
| P31 | Who can use a pack: every tenant, or only the chosen ones (products already made unchanged) | `/platform/packs/[id]?tenants` | platform-owner | R1 | US-9 | F1.9 | — |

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
| Z9 | Session expired | overlay | owner, modeler, sales | R1 | US-1 | F2.2 | — |
| Z10 | Organization suspended | `/suspended` | owner, modeler, sales | R1 | US-9 | F2.12 | — |
| Z11 | Passkeys not supported on this device | `/sign-in` | visitor | R1 | US-1 | F2.2 | — |
| Z12 | Read-only during maintenance | banner | owner, modeler, sales | R1 | US-1 | F2.8 | — |
| Z13 | Signed in as a user (impersonation banner) | banner | platform-owner | R1 | US-9 | F2.12 | — |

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
| M11 | Discount approval requested | email | sales-manager | R2 | — | F5.7 | — |
| M12 | Discount approved or rejected | email | sales | R2 | — | F5.7 | — |
| M13 | Order confirmation | email | end-customer | R2 | — | F5.8 | — |
| M14 | Quote accepted by customer | email | sales | R2 | — | F5.8 | — |
| M15 | Support access notice (to tenant owner) | email | owner | R1 | US-9 | F2.12 | — |
| M16 | New sign-in on a device | email | owner, modeler, sales | R1 | US-1 | F2.2 | — |
| M17 | Data export ready | email | owner | R2 | — | F2.9 | — |
| M18 | Weekly digest | email | owner | R2 | — | F7.3 | — |
| M19 | Dealer invitation | email | dealer | R2 | — | F2.11 | — |
| M20 | Plan limit approaching | email | owner | R3 | — | F7.1 | — |
| M21 | Invoice | email | owner | R3 | — | F7.2 | — |
| M22 | eve maintenance proposal | email | modeler | R3 | — | F4.11 | — |

## Gaps found while mapping

The public site (A1, A2) has no feature in the roadmap. Proposal: add a task "Public site and demo request" under F6.6 (R1 release).

## Not screens

These roadmap items have no screen of their own: engine runtime on npm (F6.7, documented in A4), SDK generated types (F6.2), event bus internals (F6.9), self-hosted distribution (F7.5, documented outside the app), penetration tests (F7.6).
