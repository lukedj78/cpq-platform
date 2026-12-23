# MCP server

`$CPQ_URL/api/mcp`, Streamable HTTP, `Authorization: Bearer $CPQ_API_KEY`. The server lists only the tools of the
key's scopes and answers every tool with JSON (an error as `{ "error": { code, message, details } }`).

```sh
claude mcp add --transport http cpq "$CPQ_URL/api/mcp" --header "Authorization: Bearer $CPQ_API_KEY"
```

| Tool | Scope | REST equivalent |
|---|---|---|
| `list_products` | configure | `GET /products` |
| `describe_product` | configure | `GET /products/{key}` |
| `validate_configuration` | configure | `POST /configurations/validate` |
| `price_configuration` | configure | `POST /prices` |
| `save_configuration` | configure | `POST /configurations` |
| `get_draft` | models:draft | the product's draft: document, status, changes, diagnostics |
| `change_draft` | models:draft | one change: `{ product, command: { type: "attribute.add", attribute: {…} } }`; the input schema lists every command |
| `undo_change` | models:draft | takes the last change off |
| `simulate_draft` | models:draft | the engine on the draft for some selections |
| `run_draft_tests` | models:draft | the product's test cases on the draft |
| `compare_versions` | models:draft | what changed between versions, or a version and the draft |
| `request_review` | models:draft | sends the draft to review |

## Changing a model

1. `get_draft` and read `document.model` and `draft.diagnostics`.
2. One `change_draft` per change; a refused change leaves the draft as it was and says why (`invalid`,
   `not_found`). Do not batch unrelated changes into one command.
3. `simulate_draft` with real choices and `run_draft_tests`; `compare_versions` to show the person the difference.
4. `request_review` when the engine finds it publishable and the tests pass.
5. Tell the person: **a person of the organization approves and publishes it in the app.** No tool publishes, and
   until then quotes and the website keep using the published version.
