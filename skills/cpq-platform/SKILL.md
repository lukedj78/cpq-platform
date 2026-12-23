---
name: cpq-platform
description: Use when an agent configures, prices or quotes a product of an organization that uses CPQ Platform (its REST API v1 or its MCP server), when it connects the platform to an ERP, CRM or shop, or when it changes a product model's draft over MCP. Covers the API key and scopes, the configure → validate → save → quote loop, the engine's answers, quotes and their states, idempotent writes, webhooks and the mistakes that actually happen.
compatibility: Requires CPQ_API_KEY (made in Settings > API keys) and CPQ_URL, the organization's app address. Network access limited to that host only.
metadata:
  requires-env: CPQ_API_KEY, CPQ_URL
  allowed-hosts: the host of CPQ_URL
---

# CPQ Platform

A deterministic configuration engine decides whether a product configuration is valid and what it costs. You pass
it choices and report its answer. **Never compute a price, check a rule or fill a value yourself**: the same choices
on the same model version at the same date always give the same answer, and that answer is the only one that counts.

- Base URL: `$CPQ_URL/api/v1`, JSON in and out, `Authorization: Bearer $CPQ_API_KEY`.
- The whole contract, machine-readable: `GET $CPQ_URL/api/v1/openapi.json` (no key needed). Read it for any detail
  this file does not cover instead of guessing.
- MCP server: `$CPQ_URL/api/mcp` (Streamable HTTP, same key). If your client has it connected, prefer its tools; the
  loop below is the same. See [references/mcp.md](references/mcp.md).
- TypeScript: the SDK `@cpq-platform/sdk` in the same repository, with retries and idempotency built in.
- Write responses to a file and read the file; do not pipe JSON through `echo`.

## Getting a key

A person who is owner or admin of the organization makes the key in **Settings > API keys**, with **only** the scopes
the task needs, and puts it in your environment as `CPQ_API_KEY`. Never ask them to paste it into the chat. `cpq_test_`
keys are for trying things out; `cpq_live_` for real work.

| Scope | Unlocks |
|---|---|
| `configure` | Read published products, validate and price choices, save configurations (REST and MCP) |
| `quotes:read` | Read quotes |
| `quotes:write` | Issue a quote from a saved configuration; record sent, accepted, declined |
| `requests:read` | Read the requests sent from the configurator on the company's website |
| `integrations:write` | Mark a quote or a request imported, with your system's own number |
| `models:draft` | MCP only: change a product's draft (never publish) |

A key acts inside its organization only, with a sales person's rights; every change is in the organization's activity
register under the key's name. The platform fetches nothing on your behalf: it calls only the webhook addresses the
organization set up.

## The loop: from nothing to a quote

1. **Find the product.** `GET /products` lists the published products by `key` (e.g. `porta`). Use the `key`, not the
   `id`, in every call that takes `product`.
2. **Read its model before choosing.** `GET /products/{key}` returns `model.attributes`: each has an `id`, a `type`
   (`integer`, `number`, `enum`, `boolean`…), its `min`/`max` for measures, and for `enum` its `options`, each with an
   `id`. Choices are `selections`: attribute `id` → value, where an enum value is the option's **`id`**, exactly as
   written, and a measure is a **number**, not text.
3. **Ask the engine until it says yes.** `POST /configurations/validate` with `{ "product", "selections" }`. Read
   `status`:
   - `valid` / `validWithWarnings`: done; `price` holds the price (`warnings` say why, if any).
   - `incomplete`: `missing` lists the attributes still to choose. Ask the user for them; do not pick for them.
   - `invalid`: `violations[].message` says which rule is broken, in the organization's words, and
     `selection_errors[]` which value is not allowed (`attr`, `message`). Show the message to the user and change the
     choice; never drop a constraint by changing an unrelated value.
   `values` is what the engine decided, including values it derived. Nothing is saved by this call.
4. **Show the user the price, as the engine gave it.** Money is in cents, as a decimal string: `"122000"` is 1,220.00.
   `price.gross` includes VAT, `price.net` does not; `price.lines` is the breakdown. Pass `date` (YYYY-MM-DD) for
   another price date and `customer_id` for a customer's own price list.
5. **Save it.** `POST /configurations` with `{ "product", "selections", "name" }`, where `name` is what the sales team
   will recognise (usually the customer). Send an `Idempotency-Key` header (any unique string, reused on retries).
   The answer has the configuration's `id` and `code` (`CFG-…`). An incomplete or invalid configuration is saved too,
   with its status, so check step 3 first.
6. **Issue the quote** (needs `quotes:write`). `POST /quotes` with `{ "configuration_id": "<id from step 5>" }` and an
   `Idempotency-Key`. Only a `valid` configuration with a price becomes a quote. The answer is the quote's frozen
   snapshot: `code` (`PR-2026-0001`), `total`, `breakdown`, `model_version`. Tell the user the code and the total.
7. **Record what the customer answered.** `POST /quotes/{id}/events` with `{ "kind": "sent" }`, then `accepted` or
   `declined`. The order is fixed: a draft quote must be `sent` before it can be accepted. `accepted` tells the
   organization's systems (webhook `quote.accepted`).

The step is done only when the user has seen the engine's answer: the status, the messages, the price, the codes.

## Writing safely

Every `POST` that creates something takes `Idempotency-Key`. Same key and same body within 24 hours: you get the first
answer back, with header `idempotent-replayed: true`, and nothing is created twice. Same key, different body: `409`
with `details.reason = "idempotency_mismatch"`: you reused a key by mistake, make a new one. Retry on network errors,
`429` (wait `retry-after` seconds) and `5xx`, always with the same key. Limit: 120 requests a minute per key, shared
by REST and MCP.

## Reading lists

Lists return `{ data, has_more, next_cursor }`. Pass `cursor=<next_cursor>` for the next page and `limit` (1 to 100,
default 25). `GET /quotes?status=accepted&imported=false` is what a system has not taken yet; after taking one, mark it
with `PUT /quotes/{id}/external-reference` `{ "external_ref": "<your number>" }` (`integrations:write`).

## Errors

Every error is `{ "error": { "code", "message", "details"? }, "request_id" }`. Quote `request_id` to the organization
if you report a problem.

| Status | `code` | What to do |
|---|---|---|
| 400 | `invalid_request` | The body or a parameter is wrong; `details.field` names it. `configuration is incomplete` on `POST /quotes`: go back to step 3. |
| 401 | `unauthorized` | Missing, wrong or revoked key. Ask the person for a new key; do not retry. |
| 403 | `forbidden` | The key lacks the scope in `details.scope`. Ask the owner to add it; do not retry. |
| 404 | `not_found` | Unknown product key, version, quote or configuration, or no such endpoint. |
| 409 | `conflict` | A state that does not allow it (`a draft quote cannot be accepted`) or an idempotency mismatch. Read `details`. |
| 429 | `rate_limited` | Wait `retry-after` seconds, then retry with the same `Idempotency-Key`. |

## Common mistakes

Each of these happened while driving the platform.

| Mistake | Fix |
|---|---|
| A measure sent as text: `"larghezza": "3000"` comes back `invalid`, `value "3000" is outside the attribute domain` | Send numbers as JSON numbers: `"larghezza": 3000` |
| An option sent by its label or another case: `"manto": "Acciaio"` is outside the domain | Use the option's `id` from the model, exactly: `"acciaio"` |
| An attribute the model does not have: `selection_errors` says `unknown attribute` | Use only the attribute ids from `GET /products/{key}` for that version |
| Saving an incomplete configuration, then `POST /quotes` answers `400 configuration is incomplete` | Validate first; save and quote only when `status` is `valid` |
| `accepted` on a quote never sent: `409 a draft quote cannot be accepted` | Record `sent` first, then `accepted` |
| An `Idempotency-Key` reused for a different body: `409 idempotency_mismatch` | One key per intended write; reuse it only to retry that same write |
| A price shown as 122000 euros | Amounts are cents as strings: divide by 100 for people, never parse into a float for sums |
| The key read from a file with its trailing newline: the server rejects the header | Trim the key before building `Authorization` |
| Using the product `id` where `product` is asked | `product` is always the `key` |

Endpoints with bodies: [references/endpoints.md](references/endpoints.md). Webhooks, for systems that should be told
instead of asking: `docs/integrations/webhooks.md` in the repository.
