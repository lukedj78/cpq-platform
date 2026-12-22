# REST API v1

Configure, validate, price and quote the organization's published products from your own systems: an ERP, an
e-commerce, a sales app. The full description is OpenAPI 3.1 at **`/api/v1/openapi.json`** (public, no key), ready
for Postman, Insomnia or a client generator. For TypeScript there is the SDK, `@cpq-platform/sdk`.

The engine decides: the same selections on the same model version, at the same price date, always give the same
answer. The API passes its inputs and its answer, nothing else.

## Keys and scopes

Every request carries an API key from **Settings > API keys**:

```http
Authorization: Bearer cpq_live_…
```

`cpq_test_…` keys are for trying things out. A key acts inside its organization only, with the rights of a sales
person, and every change it makes is in the activity register with the key's name and the channel `api`.

| Scope | Allows |
|---|---|
| `configure` | Read the published products, validate and price selections, save configurations. |
| `quotes:read` | Read quotes. |
| `quotes:write` | Issue a quote from a saved configuration; record sent, accepted, declined. |

A missing or wrong key gets `401`; a key without the scope gets `403`.

## Endpoints

| Method and path | Scope | What it does |
|---|---|---|
| `GET /products` | configure | Published products, by key, a page at a time. |
| `GET /products/{key}` | configure | The latest published version (or `?version=`), with its model. |
| `POST /configurations/validate` | configure | The engine's answer for `selections`, with the price. Saves nothing. |
| `POST /prices` | configure | The price at `date` (default today, UTC). Saves nothing. |
| `POST /configurations` | configure | Saves a configuration. |
| `GET /configurations/{id}` | configure | A saved configuration. |
| `GET /quotes` | quotes:read | Quotes, newest first; `?status=draft\|sent\|accepted\|declined\|expired`. |
| `POST /quotes` | quotes:write | Issues a quote from `configuration_id`, priced today. |
| `GET /quotes/{id}` | quotes:read | The quote's frozen snapshot, as the webhooks carry it, with status and events. |
| `POST /quotes/{id}/events` | quotes:write | `{ "kind": "sent" \| "accepted" \| "declined" }`. Accepted sends `quote.accepted`. |

Paths are under `/api/v1`.

## A first call

```bash
curl https://<app>/api/v1/configurations/validate \
  -H "Authorization: Bearer $CPQ_API_KEY" -H "content-type: application/json" \
  -d '{"product":"porta","selections":{"larghezza":3000,"manto":"acciaio"}}'
```

```json
{
  "product": { "id": "477d…", "key": "porta", "name": "Porta industriale" },
  "version": { "id": "1f13…", "number": 1, "document_sha256": "c505…", "published_at": "2026-12-22T09:00:00.000Z" },
  "date": "2026-12-22",
  "status": "valid",
  "values": { "larghezza": 3000, "manto": "acciaio" },
  "missing": [],
  "violations": [],
  "warnings": [],
  "price": { "ok": true, "currency": "EUR", "net": "100000", "vat": "22000", "gross": "122000", "lines": […], "…": "…" }
}
```

`status` is `valid`, `validWithWarnings`, `incomplete` (see `missing`) or `invalid` (see `violations`, each with
the model's own message). Money is in minor units as a decimal string.

## Errors

One shape for every error:

```json
{ "error": { "code": "invalid_request", "message": "date must be YYYY-MM-DD", "details": { "field": "date" } }, "request_id": "req_…" }
```

| HTTP | `code` | When |
|---|---|---|
| 400 | `invalid_request` | The body or a parameter is not valid; `details.field` names it. |
| 401 | `unauthorized` | No key, or not a valid one. |
| 403 | `forbidden` | The key lacks the scope (`details.scope`). |
| 404 | `not_found` | Not in the key's organization, or a product that is not published. |
| 409 | `conflict` | The state does not allow it: a quote already accepted, a deprecated version. |
| 429 | `rate_limited` | Too many requests; wait `retry-after` seconds. |
| 500 | `internal` | Our fault. Quote the `request_id`. |

Every answer has a `request-id` header.

## Pages

Lists take `limit` (1 to 100, default 25) and answer `{ data, has_more, next_cursor }`. Pass `next_cursor` back as
`cursor` for the next page.

## Rate limit

120 requests a minute per key. Every answer says where you stand: `ratelimit-limit`, `ratelimit-remaining`,
`ratelimit-reset` (seconds). Past the limit: `429` with `retry-after`.

## The SDK

```ts
import { CpqClient } from "@cpq-platform/sdk";

const cpq = new CpqClient({ apiKey: process.env.CPQ_API_KEY!, baseUrl: "https://<app>" });

const check = await cpq.configurations.validate({ product: "porta", selections: { larghezza: 3000, manto: "acciaio" } });
const cfg = await cpq.configurations.create({ product: "porta", name: "Capannone Rossi", selections: check.values as never });
const quote = await cpq.quotes.create({ configuration_id: cfg.id });
for await (const q of cpq.quotes.all({ status: "accepted" })) console.log(q.code, q.total.gross);
```

It retries a read on network errors, timeouts, `429` and `5xx`, and a write only on `429` (answered before anything
is done), with a growing pause and the server's `retry-after`. A write that timed out may have happened: read the
state back before trying again. Errors are `CpqApiError` with `status`, `code`, `requestId` and `details`.
`packages/sdk/examples/erp-bridge.ts` is a whole ERP bridge in under fifty lines: webhooks in, catch-up through the API.

## What comes next

Idempotency keys for writes (`Idempotency-Key`), a rate limit shared across servers, and an external reference on
quotes and requests so the ERP can mark them imported. Webhooks: [webhooks.md](webhooks.md).
