# Webhooks: event catalog and guide for ERP integrators

The platform tells your systems when something happens: a request arrives from the website, a quote is issued or
accepted, a product gets a new version. Each event is an HTTPS `POST` to an address you choose, signed so you can
prove it came from us. This page is for whoever connects an ERP, a CRM or an automation tool (for Zapier and Make, step by step:
[zapier-make.md](zapier-make.md)).

Set it up in **Settings > Webhooks**: add the address, choose the events, copy the secret (`whsec_…`, shown once).

## How a delivery looks

```http
POST /cpq-webhooks HTTP/1.1
content-type: application/json
user-agent: cpq-platform-webhooks/1
webhook-id: evt_5f0c2a9b1e7d4c3a8b6f0e21
webhook-timestamp: 1797950000
webhook-signature: v1,K5oZfzN95Z9UVu1EsfQmfVNQhnkZ2pj9o9NDN/H/pI4=

{"id":"evt_5f0c2a9b1e7d4c3a8b6f0e21","type":"quote.accepted","timestamp":"2026-12-22T10:13:20.000Z","data":{…}}
```

| Field | Meaning |
|---|---|
| `id` | The event's id, the same in `webhook-id`. A retry carries the same id: use it to ignore duplicates. |
| `type` | One of the events below. |
| `timestamp` | When it happened, ISO 8601 UTC. |
| `data` | The event's snapshot. It is what the engine computed and the platform stored at that moment, never a new calculation. |

Answer with any `2xx` within **10 seconds**. Do the slow work (writing the order into the ERP) after answering, or
queue it.

## Verifying the signature

The scheme is [Standard Webhooks](https://www.standardwebhooks.com). The signature is
`v1,` + base64 of HMAC-SHA256, keyed with the secret without its `whsec_` prefix (base64-decoded), over
`<webhook-id>.<webhook-timestamp>.<raw body>`. `webhook-signature` can hold several signatures separated by spaces:
accept the delivery if one matches. Refuse a timestamp more than five minutes from your clock: that stops a replay.

Always verify the **raw body** as received, before any JSON parsing.

With the SDK (`@cpq-platform/sdk`, any runtime with Web Crypto):

```ts
import { verifyWebhook, WebhookVerificationError } from "@cpq-platform/sdk";

const event = await verifyWebhook(process.env.CPQ_WEBHOOK_SECRET!, request.headers, rawBody);
```

Any Standard Webhooks library works too (`standardwebhooks` for Node, Python, Go, PHP, Java, Ruby, C#). By hand,
in PHP:

```php
$secret = base64_decode(substr(getenv('CPQ_WEBHOOK_SECRET'), 6));
$signed = $_SERVER['HTTP_WEBHOOK_ID'] . '.' . $_SERVER['HTTP_WEBHOOK_TIMESTAMP'] . '.' . $rawBody;
$expected = 'v1,' . base64_encode(hash_hmac('sha256', $signed, $secret, true));
$ok = abs(time() - (int) $_SERVER['HTTP_WEBHOOK_TIMESTAMP']) <= 300
   && in_array(true, array_map(fn ($s) => hash_equals($expected, $s), explode(' ', $_SERVER['HTTP_WEBHOOK_SIGNATURE'])), true);
```

## Retries

A delivery that does not get a `2xx` (an error status, a timeout, a refused connection) is tried again after
1 minute, 5 minutes, 30 minutes, 2 hours, 8 hours and 24 hours: seven attempts in all. Then it is marked failed and
stays in the log, where **Riprova ora** sends it again. Redirects are not followed.

Deliveries go out right after the event. Retries go out when the dispatcher runs; on the current hosting plan it runs
once a day, so a retry can arrive later than its pause says.

Events can arrive more than once and, across events, out of order. Make your handler idempotent by `id`, and by the
object's own id (`data.id`) for what you create on your side.

## Event catalog

Money is always in minor units (cents) as a decimal string: `"122000"` is 1,220.00. Use a decimal or integer type,
never a float.

### `request.created`

A visitor sent a configuration from the configurator on the company's website. The engine has already checked it: an
invalid configuration is never sent.

```json
{
  "id": "4b9e…",
  "created_at": "2026-12-22T10:13:20.000Z",
  "locale": "it",
  "contact": { "name": "Anna Rossi", "email": "anna@example.com", "phone": "333 000 1122", "postcode": "20121", "message": null },
  "configuration": {
    "id": "0f82…",
    "code": "CFG-2612-BTV",
    "status": "valid",
    "selections": { "tipologia": "due_ante", "larghezza": 1400, "altezza": 2560 },
    "price": { "gross": "122000", "currency": "EUR" }
  },
  "product": { "id": "477d…", "key": "portafinestra", "name": "Portafinestra" },
  "model_version": { "id": "1f13…", "number": 3, "document_sha256": "c505…" }
}
```

`configuration.price` is `null` when the product has no price for it. The request is the start of a sale: in the ERP
it usually becomes a lead or a customer enquiry.

### `quote.created`

A quote was issued from a saved configuration, in the app or through the API. `data` is the quote's frozen snapshot,
the same the PDF is printed from:

```json
{
  "id": "eaa0…",
  "code": "PR-2026-0001",
  "title": "Capannone Rossi",
  "issued_at": "2026-12-22T10:13:20.000Z",
  "price_date": "2026-12-22",
  "issuer": { "name": "Marco Bianchi" },
  "product": { "id": "477d…", "key": "porta", "name": "Porta industriale" },
  "model_version": { "id": "1f13…", "number": 1, "document_sha256": "c505…" },
  "configuration": { "id": "0f82…", "code": "CFG-2612-BTV" },
  "selections": { "larghezza": 3000, "manto": "acciaio" },
  "breakdown": { "ok": true, "currency": "EUR", "lines": [{ "id": "base", "label": "Base", "amount": "100000" }], "net": "100000", "vat": "22000", "gross": "122000", "…": "…" },
  "total": { "gross": "122000", "currency": "EUR" },
  "positions": 1
}
```

`breakdown` is the engine's price of the first position. `total` is the whole quote: every position, gross times
quantity, plus the extra items. `model_version.document_sha256` names the exact model the price came from: the same
selections on the same version always give the same answer.

### `quote.accepted`

The customer accepted the quote: a seller recorded it on the quote page, or your system did through the API. The
same snapshot as `quote.created`, plus `accepted_at`. This is where the ERP usually opens the order.

### `model.published`

A product has a new version. Useful to refresh a catalog or a price cache.

```json
{
  "product": { "id": "477d…", "key": "porta", "name": "Porta industriale" },
  "model_version": { "id": "9a1c…", "number": 4, "document_sha256": "e3b0…", "note": "Nuovi colori RAL" },
  "published_at": "2026-12-22T10:13:20.000Z"
}
```

### `webhook.test`

Sent by **Prova** in Settings > Webhooks, only to that endpoint: `{ "endpoint_id": "…", "message": "Test event from
the configurator" }`. Answer `2xx` and ignore it.

## Connecting an ERP: the usual recipe

1. Add an endpoint with `request.created` and `quote.accepted`.
2. On `request.created`: create the enquiry or the customer, keyed by `data.id`.
3. On `quote.accepted`: open the order from `data.selections` and `data.total`, keyed by `data.id`. Keep
   `data.code` (PR-…) on the order: it is the number the customer has on the PDF.
4. Once imported, write your own number back: `PUT /api/v1/quotes/{id}/external-reference` (and
   `/requests/{id}/external-reference`). When your system was down, catch up with
   `GET /api/v1/quotes?status=accepted&imported=false` and `GET /api/v1/requests?imported=false` (see
   [api.md](api.md)).

For the order lines, read `data.selections` (the customer's choices, by attribute id) and, if the ERP prices on its
own, compare with `data.total`: a difference means the two price lists disagree, not that the quote is wrong.
