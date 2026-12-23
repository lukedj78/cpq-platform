# ADR 0019 — Agents on the public configurator: an MCP server and the ui-sdk bridge

- Status: Accepted (2026-12-20). Founder request: "il sito vetrina Valbrina è fatto con componenti UI-SDK, quindi è possibile creare il bridge … e un controllo tramite MCP, quindi da poter controllare tramite gli agenti, come Claude Code o un Codex di turno", then "Dobbiamo fare sia MCP che bridge insieme", on the limit "chi lo usa tramite una sua chiave attiva l'MCP", then "fai entrambe le cose, chiave e OAuth".
- Extended: 2026-12-22, the bridge in the app's own configurator (decision 7). Founder: "Abbiamo creato il bridge. Potremmo usare quello o anche l'MCP o il webMCP", then, on the limits below, "preferisco il meglio possibile".
- Extends: ADR 0001 (the engine runs without Next.js), ADR 0012 (eve proposes, the engine decides). Roadmap: F6.3 (MCP server), F6.8 (widget). Plan: the "Piano: Valbrina controllabile dagli agenti" doc.

## Context

The widget (F6.8) lets a customer configure a published product on the organization's own site and send a request. Its UI is built from `packages/ui`, which sits on `@ui-sdk/react` (0.1.0-beta). ui-sdk ships an agent bridge (`createAgent`, with `snapshot`, `query` and `act` tools, and `registerTools` for WebMCP), unused so far. No MCP server exists yet.

Agents reach a configurator in two ways: a coding agent (Claude Code, Codex) talks to an MCP server over HTTP; a browser agent (ChatGPT, Chrome) uses the page it has open. Browser agents do not discover WebMCP tools registered inside an iframe, and the widget is an iframe on the customer's site.

## Decision

1. **Two doors, one rule.** Agents get the public configurator through (a) an MCP server of the widget and (b) the ui-sdk bridge in the widget page, republished on the host page. Both act as a customer would: they choose; the engine decides validity, constraints and price on the published version. No agent tool on these doors changes a model, a price list or a setting.
2. **MCP server of the widget.** A new package `packages/mcp` builds the server (`@modelcontextprotocol/server`, v2) on `services` and `engine` only; `apps/web` serves it at `/api/mcp` (Streamable HTTP, stateless), the organization taken from the key. Tools: `describe_product` (attributes and allowed values of a product the widget offers), `configure` (selections → the engine's status, messages and, when the price is shown, the price), `request_quote` (sends the request). The same reach as the widget: only the products switched on in Settings › Widget, the price only when shown, and only the public price lists valid that day (never a customer's list).
3. **Bridge in the widget.** The widget page creates the ui-sdk agent bridge over its own components. Sending the request is a step for a person: the bridge marks it `confirm`, so an agent stops and asks. `widget.js` relays `snapshot`, `query` and `act` from the host page to the iframe by `postMessage`, with the origins checked as today, and registers them through WebMCP on the host page.
4. **The request needs the customer's consent.** `request_quote` takes the contact and an explicit `consent: true`; the server runs the engine again on the stored version, as for the widget form, and keeps the limit of 5 requests an hour per email address on top of the key's own limit. The bridge never presses Send on its own.
5. **Each user turns the MCP on: with an API key or with OAuth.** The MCP server answers only an authenticated request:
   - **API key.** Made by the organization's owner in Settings › API keys (board C5) with the permission `configure`, in the organization's own `api_keys` table (tenant RLS, audit): stored as a SHA-256 hash, shown once, revocable, rate limited per key (default 60 calls a minute). Not Better Auth's API key plugin: its keys belong to a user, ours to the organization, behind the same row-level security and activity register as the rest of its data. A request finds its key's organization through one database function, `api_key_resolve`. Sent as `Authorization: Bearer`. For scripts, CI and agents that cannot open a browser.
   - **OAuth 2.1.** Better Auth becomes the authorization server (`@better-auth/oauth-provider`): the MCP server publishes its protected resource metadata, a client such as Claude Code or Codex registers itself, opens the sign-in (the same email code), the person picks the organization and approves the access on a consent screen, and the client gets a short-lived token with the scope `configure`, refreshed and revocable. For a person working in their own agent.
   Either way the credential names the organization, so the address carries no slug, every call is audited under the key or the person, and the limit is counted per key or per token. The bridge on the page needs neither: it acts inside the widget the visitor already has open, under the widget's own switches. The modelling tools of F6.3 come later, with their own scopes.
6. **ui-sdk is in beta.** We depend on its agent API knowing it can change; the bridge stays in one module of the widget so an upgrade touches one place.

7. **Bridge in the app's configurator (2026-12-22).** The seller's configurator offers the same bridge, and registers it through WebMCP where the browser has it. There an agent acts with the access of whoever is signed in, so its reach is narrower than the page:
   - it is on only while the configurator is open (`startPageAgentBridge`): leaving the page takes it off `window` and WebMCP, stops a call under way, and a bridge someone kept hold of answers no more;
   - it sees steps, choices, measures and the price the seller sees (as a fact), never the app's frame: menu, organization, account and support banner are `data-agent-hidden`, and so are the menus they open;
   - "Salva configurazione" and "Aggiungi al preventivo" are `data-agent-confirm`: an agent is told to ask the person.
   The engine stays the only judge, as everywhere. No other page of the app starts the bridge; one that needs it extends this decision first. `configure-agent.spec.ts` holds these limits.

8. **The organization's MCP server (2026-12-22, roadmap F6.3).** Before the widget's public tools of decision 2, `/api/mcp` serves the organization's own agents: the REST API's door for agents (F6.1), on the same key. The key decides the tools: with `configure` the configuration tools (list and describe products, validate, price, save a configuration) with a sales person's reach, as on the REST API, so customer price lists included; with the new scope `models:draft` the draft tools (read the draft, one change through the same command door as the editor and eve, undo, simulate, run the tests, compare versions, ask for the review) with a modeller's reach. No tool approves or publishes: an agent's change is a draft until a person publishes it. Every change is audited on the channel `mcp` under the key; the limit is the key's one budget, shared with the REST API (120 a minute, not a separate 60). The widget's public tools (decision 2: the widget's products and public prices only, `request_quote` with consent) come at `/api/mcp/widget`, and OAuth (decision 5) after them. How to connect: `docs/integrations/mcp.md`.

## Consequences

- API keys (F6.1, board C5) and an OAuth consent screen (a new board) come forward: they are the MCP's doors.
- `boundaries.json` gains `packages/mcp` (may depend on `services`, `engine`, `contracts`).
- The engine stays the only judge: an agent's configuration is worth exactly what the engine says, and the request is re-run on the server.
- The flow gains an entry "Agent via MCP" into the configurator; F6.3 starts with the configuration, validation and price tools.

## Plan (small pull requests, merged on green CI; MCP and bridge advance together)

1. This ADR, boundaries and roadmap entries.
2. Bridge: the ui-sdk agent bridge in the widget, the confirm on Send, tried from the console.
3. MCP: API keys (C5) in `api_keys`, create, list and revoke with audit; then the settings page from the board (the "New key" form is a new state, its board first).
4. Bridge: the relay in `widget.js` and WebMCP on the host page.
5. MCP: `packages/mcp` with the three tools and the route, authenticated by API key; how to connect Claude Code and Codex.
6. MCP: OAuth with Better Auth's OAuth provider, protected resource metadata on the MCP route, the consent screen (its board first, for Luca's approval).
7. The whole run on `/demo/valbrina`: Claude Code configures a window over MCP and the request shows in Richieste dal sito; a browser agent does the same from the page.
