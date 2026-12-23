# MCP server

An agent (Claude Code, Codex, Cursor, an assistant of your own) works with the organization's configurator through
the MCP server at **`/api/mcp`** (Streamable HTTP). It is the REST API's door for agents: the same key, the same
rights, the same activity register, the same limit. The engine decides; an agent's configuration is worth exactly
what the engine says (ADR 0012, ADR 0019).

## Connect

Make a key in **Settings > API keys** with `configure`, `models:draft` or both. Then:

```sh
# Claude Code
claude mcp add --transport http cpq https://<your app>/api/mcp --header "Authorization: Bearer cpq_live_…"
```

```toml
# Codex: ~/.codex/config.toml
[mcp_servers.cpq]
url = "https://<your app>/api/mcp"
bearer_token_env_var = "CPQ_API_KEY"   # export CPQ_API_KEY=cpq_live_…
```

Any client that speaks Streamable HTTP and sends a header works the same way. Keep the key out of files you share
or commit.

### Without a key: OAuth (board B15)

A client that speaks MCP authorization connects with the address alone (`claude mcp add --transport http cpq
https://<your app>/api/mcp`). The server answers `401` with `resource_metadata`; the client reads
`/.well-known/oauth-protected-resource/api/mcp` and `/.well-known/oauth-authorization-server/api/auth`, registers
itself, and sends the person to sign in and approve it on **`/oauth/consent`** (board B15), where they pick the
organization. The token acts as that person in that organization, with the `configure` scope only: it reads,
configures and saves, never publishes models or sends quotes. It lasts an hour and is renewed while the approval
stands; the organization needs the `mcp` function on. Every change is in the register under the person's name.

## Tools

The server lists only the tools of the key's scopes.

| Tool | Scope | What it does |
|---|---|---|
| `list_products` | configure | The published products, by key, with their latest version. |
| `describe_product` | configure | A product's model: attributes, allowed values, measures, modules, rules. |
| `validate_configuration` | configure | The engine on the selections: status, decided values, what is missing, violations, price. Saves nothing. |
| `price_configuration` | configure | The price of a complete configuration, at a date and for a customer. |
| `save_configuration` | configure | Saves it for the sales team, who can turn it into a quote. |
| `get_draft` | models:draft | The product's draft: document, status, changes, what the engine reports. |
| `change_draft` | models:draft | One change (`attribute.add`, `rule.update`, `priceRule.add`…), checked by the engine. |
| `undo_change` | models:draft | Takes the last change off. |
| `simulate_draft` | models:draft | The engine on the draft for some selections. |
| `run_draft_tests` | models:draft | The product's test cases on the draft. |
| `compare_versions` | models:draft | What changed between two versions, or between a version and the draft. |
| `request_review` | models:draft | Sends the draft to review, if the engine finds it publishable and every test passes. |

**Changes make drafts, never versions.** An agent can ask for the review, but no tool approves or publishes: a
person of the organization approves the draft in the app (never the one who asked) and publishes it. Until then quotes, the widget and the REST API keep using the
published version.

## Rights, register, limit

- With `configure` the key acts as a sales person of the organization; with `models:draft` it edits drafts as a
  modeller would, and nothing else.
- Every change is in the activity register under the key's name, channel `mcp`; draft changes show in the
  product's history as made over MCP, and Undo in the editor takes them off like any other.
- One budget per key, shared with the REST API: 120 requests a minute. Over it the answer is `429` with
  `retry-after`. A missing or revoked key gets `401`; a key with neither scope gets `403`.
- A refusal by the engine or the services comes back as a tool error with `{ "error": { code, message, details } }`,
  so the agent can read why and try again.
