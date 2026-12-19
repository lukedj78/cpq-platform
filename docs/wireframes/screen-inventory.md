# Screen inventory — CPQ Platform (R1)

Source: `.workflow/PRD.md` (US-1…US-8), `.workflow/tasks.md`, `.workflow/DESIGN.md`. Roles: `visitor`, `owner`, `modeler`, `sales`, `end-customer` (website widget), `developer`.
States: `L` loading, `E` empty, `Er` error, `S` success.

## A — Public site

| ID | Screen | Route | Roles | Stories | States |
|---|---|---|---|---|---|
| A1 | Home: what it does, how eve builds the configurator, widget on your site, request a demo | `/` | visitor | US-4, US-7 | — |
| A2 | Request a demo | `/demo` | visitor | US-1 | Er, S |
| A3 | Privacy and terms | `/legal/privacy`, `/legal/terms` | visitor | US-1 | — |

## B — Authentication and onboarding

| ID | Screen | Route | Roles | Stories | States |
|---|---|---|---|---|---|
| B1 | Sign in | `/sign-in` | visitor | US-1 | Er |
| B2 | Sign up | `/sign-up` | visitor | US-1 | Er |
| B3 | Forgot / reset password | `/forgot-password` | visitor | US-1 | Er, S |
| B4 | Accept invitation | `/invite/[token]` | visitor | US-1 | Er |
| B5 | Create organization (first run) | `/onboarding` | owner | US-1 | Er |

## C — Organization and administration

| ID | Screen | Route | Roles | Stories | States |
|---|---|---|---|---|---|
| C1 | Dashboard: products, drafts in review, recent quotes and requests | `/app` | owner, modeler, sales | US-1 | L, E |
| C2 | Members and roles | `/app/settings/members` | owner | US-1 | L, E |
| C3 | Invite member | dialog | owner | US-1 | Er, S |
| C4 | Capabilities of the organization | `/app/settings/capabilities` | owner | US-1 | L |
| C5 | API keys and scopes | `/app/settings/api-keys` | owner | US-8 | L, E |
| C6 | Webhooks and deliveries | `/app/settings/webhooks` | owner | US-8 | L, E, Er |
| C7 | Audit log | `/app/settings/audit` | owner | US-1, US-5 | L, E |
| C8 | Website widget settings and embed code | `/app/settings/widget` | owner | US-7 | L |
| C9 | Organization settings | `/app/settings` | owner | US-1 | L |
| C10 | Profile and language | `/app/profile` | owner, modeler, sales | US-1 | — |

## D — Product modeling

| ID | Screen | Route | Roles | Stories | States |
|---|---|---|---|---|---|
| D1 | Products | `/app/products` | modeler, sales | US-2 | L, E |
| D2 | Product overview: versions, state, draft | `/app/products/[id]` | modeler | US-2, US-3 | L |
| D3 | Visual editor (React Flow): Modules, attributes, Rules, Constraints | `/app/products/[id]/editor` | modeler | US-2, US-5 | L, E, Er |
| D4 | Node properties panel | panel | modeler | US-2 | Er |
| D5 | Attribute and options editor | panel | modeler | US-2 | Er |
| D6 | Rule / Constraint condition builder | panel | modeler | US-2 | Er |
| D7 | Formula editor with diagnostics | panel | modeler | US-2 | Er |
| D8 | Price list editor | `/app/products/[id]/pricing` | modeler | US-2, US-6 | L, E, Er |
| D9 | Draft changes and submit for review | `/app/products/[id]/draft` | modeler | US-3, US-5 | E |
| D10 | Review and approve a version (diff) | `/app/products/[id]/review/[version]` | owner, modeler | US-3 | L |
| D11 | Version history | `/app/products/[id]/versions` | modeler | US-3 | L |

## E — Test studio

| ID | Screen | Route | Roles | Stories | States |
|---|---|---|---|---|---|
| E1 | Test cases | `/app/products/[id]/tests` | modeler | US-3 | L, E |
| E2 | Test case editor | panel | modeler | US-3 | Er |
| E3 | Test run report | `/app/products/[id]/tests/runs/[run]` | modeler | US-3 | L, Er, S |
| E4 | Simulate a configuration | `/app/products/[id]/simulate` | modeler | US-3, US-6 | L |

## F — eve (AI modeling)

| ID | Screen | Route | Roles | Stories | States |
|---|---|---|---|---|---|
| F1 | eve panel: interview and conversation | panel | modeler | US-4, US-5 | L, E, Er |
| F2 | Upload documents (price lists, spec sheets) | dialog | modeler | US-4 | L, Er, S |
| F3 | AI draft review with sources (accept, edit, reject) | `/app/products/[id]/ai-review` | modeler | US-4 | L, E |
| F4 | Open questions from eve | panel | modeler | US-4 | E |
| F5 | eve change proposal (before it reaches the draft) | overlay | modeler | US-5 | — |

## G — Sales

| ID | Screen | Route | Roles | Stories | States |
|---|---|---|---|---|---|
| G1 | Configurations | `/app/configurations` | sales | US-6 | L, E |
| G2 | Configurator: choices, allowed values, live price | `/app/configure/[product]` | sales | US-6 | L, Er |
| G3 | Why is this unavailable (explanation) | overlay | sales | US-6 | — |
| G4 | Quote preview and PDF | `/app/quotes/[id]` | sales | US-6 | L |
| G5 | Quotes | `/app/quotes` | sales | US-6 | L, E |
| G6 | Customers | `/app/customers` | sales | US-6 | L, E |
| G7 | Customer detail and price list | `/app/customers/[id]` | sales | US-6 | L |
| G8 | Quote requests from the website | `/app/requests` | sales | US-7 | L, E |

## H — Website widget (on the customer's site)

| ID | Screen | Route | Roles | Stories | States |
|---|---|---|---|---|---|
| H1 | Widget configurator | `/embed/[org]/[product]` | end-customer | US-7 | L, Er |
| H2 | Quote request form | `/embed/[org]/[product]/request` | end-customer | US-7 | Er |
| H3 | Request sent | `/embed/[org]/[product]/sent` | end-customer | US-7 | S |

## I — Developers

| ID | Screen | Route | Roles | Stories | States |
|---|---|---|---|---|---|
| I1 | SDK example app: configure and quote via the SDK | `examples/sdk-app` `/` | developer | US-8 | L, Er |

## Z — System

| ID | Screen | Route | Roles | Stories | States |
|---|---|---|---|---|---|
| Z1 | Not found | `/404` | visitor, owner, modeler, sales | US-1 | — |
| Z2 | Error | `error` | visitor, owner, modeler, sales | US-1 | — |
| Z3 | No permission / Capability not active | `/app/*` | owner, modeler, sales | US-1 | — |
