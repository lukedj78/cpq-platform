# REST API v1: endpoints

Base `$CPQ_URL/api/v1`. The authoritative contract is `GET /openapi.json`; this is the short version.

| Method and path | Scope | Body or query | Answer |
|---|---|---|---|
| `GET /products` | configure | `limit`, `cursor` | `{ data: [{ id, key, name, version: { id, number, document_sha256, published_at } }], has_more, next_cursor }` |
| `GET /products/{key}` | configure | `version` (number) | `{ id, key, name, version, model }` |
| `POST /configurations/validate` | configure | `{ product, selections, version?, date?, customer_id? }` | `{ product, version, date, status, values, formulas, missing, violations, warnings, selection_errors, ignored_selections, price }` |
| `POST /prices` | configure | same as validate | `{ product, version, date, status, price }` |
| `POST /configurations` | configure | `{ product, name, selections, version? }` + `Idempotency-Key` | `201` `{ id, code, name, source, status, product, version, selections, price, customer_id, created_at, updated_at }` |
| `GET /configurations/{id}` | configure | | the same shape |
| `GET /quotes` | quotes:read | `status`, `imported`, `limit`, `cursor` | `{ data: [{ id, code, title, status, product, configuration, customer_id, total, positions, price_date, sent_at, expires_at, external, … }], … }` |
| `GET /quotes/{id}` | quotes:read | | the snapshot below, plus `status`, `sent_at`, `expires_at`, `events`, `external` |
| `POST /quotes` | quotes:write | `{ configuration_id }` + `Idempotency-Key` | `201` snapshot: `{ id, code, title, issued_at, price_date, issuer, product, model_version, configuration, selections, breakdown, total, positions }` |
| `POST /quotes/{id}/events` | quotes:write | `{ kind: "sent" \| "accepted" \| "declined" }` + `Idempotency-Key` | the quote |
| `PUT /quotes/{id}/external-reference` | integrations:write | `{ external_ref }` | the quote, with `external: { ref, synced_at }` |
| `GET /requests` | requests:read | `imported`, `limit`, `cursor` | requests from the website configurator |
| `GET /requests/{id}` | requests:read | | `{ id, created_at, locale, contact, configuration, product, model_version, external }` |
| `PUT /requests/{id}/external-reference` | integrations:write | `{ external_ref }` | the request |

## A validate call, as it really answers

```http
POST /api/v1/configurations/validate
Authorization: Bearer cpq_live_…
Content-Type: application/json

{ "product": "porta", "selections": { "larghezza": 7000, "manto": "acciaio" } }
```

```json
{
  "product": { "id": "477d…", "key": "porta", "name": "Porta industriale" },
  "version": { "id": "1f13…", "number": 1, "document_sha256": "c505…", "published_at": "2026-12-20T…" },
  "date": "2026-12-23",
  "status": "invalid",
  "values": { "larghezza": 7000, "manto": "acciaio" },
  "missing": [],
  "violations": [{ "kind": "constraint", "id": "acciaio_max", "message": "Il manto in acciaio arriva a 6 m", "values": { … } }],
  "warnings": [],
  "selection_errors": [],
  "ignored_selections": [],
  "price": { "ok": false, "reason": "configuration is invalid" }
}
```

With `larghezza: 3000` the status is `valid` and `price` is
`{ "ok": true, "currency": "EUR", "lines": [{ "id": "base", "label": "Base", "amount": "100000" }], "net": "100000", "vat": "22000", "gross": "122000", … }`.

## Quote states

`draft` → `sent` → `accepted` or `declined`; a sent quote past its validity reads `expired`. Any other move is `409`.
