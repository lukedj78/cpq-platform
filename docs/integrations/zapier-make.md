# Zapier and Make: the webhooks without a developer

For a company without developers, an automation tool connects the platform's events to the rest of its tools: a row
in a spreadsheet for every request from the website, an email to the office when a quote is accepted, a deal in the
CRM. This page shows the two common tools; the events and their fields are in [webhooks.md](webhooks.md).

## The idea in three steps

1. The tool gives you an address that receives webhooks. You add it in **Settings > Webhooks** with the events you
   want.
2. **Prova** sends a test event; the tool learns the shape from it. Then the real events arrive on their own.
3. You map the fields (`data.contact.email`, `data.total.gross`…) into the next step: spreadsheet, email, CRM.

## Zapier

1. New Zap. Trigger: **Webhooks by Zapier**, event **Catch Hook**. Copy the webhook URL Zapier shows.
2. In the platform, **Settings > Webhooks > Nuovo endpoint**: paste the URL, choose for example **Richiesta dal
   sito** (`request.created`) and **Preventivo accettato** (`quote.accepted`), **Crea endpoint**. Keep the secret (`whsec_…`) somewhere safe.
3. Press **Prova** on the endpoint, then **Test trigger** in Zapier: the `webhook.test` event appears. To see the
   fields of a real event, send one (a request from the website configurator, a quote marked accepted) and test
   again.
4. Add a **Filter by Zapier** step: only continue if `type` exactly matches `request.created` (one Zap per event
   keeps each Zap simple). The test events are filtered out the same way.
5. Add the action: Google Sheets **Create Spreadsheet Row**, Gmail **Send Email**, your CRM's **Create Deal**…, and
   map the fields.

## Make

1. New scenario. First module: **Webhooks > Custom webhook**, **Add** a webhook, copy its address.
2. Add it in **Settings > Webhooks** as above, and press **Prova** while the module is waiting for data
   (**Run once**): Make learns the structure.
3. After the webhook, a **Router** with one route per `type` (filter: `type` equal to `quote.accepted`, and so on).
4. On each route, the modules you need: Google Sheets **Add a Row**, Email, your CRM.

## Fields people usually want

| Event | Field | What it is |
|---|---|---|
| `request.created` | `data.contact.name`, `data.contact.email`, `data.contact.phone` | Who asked |
| `request.created` | `data.product.name`, `data.configuration.code` | What they configured |
| `request.created` | `data.configuration.price.gross` | The price shown on the site, in cents (may be empty) |
| `quote.created`, `quote.accepted` | `data.code`, `data.title` | The quote's number and title |
| `quote.created`, `quote.accepted` | `data.total.gross`, `data.total.currency` | The total, in cents |
| `quote.accepted` | `data.accepted_at` | When the customer said yes |

**Money is in cents, as text.** `"122000"` is 1,220.00. Divide by 100 before writing it where people read it: in
Zapier with **Formatter by Zapier > Numbers > Perform Math Operation**, in Make with `{{parseNumber(data.total.gross) / 100}}`.

## Duplicates

A delivery is retried when the tool does not answer in time, so the same event can arrive twice. Before creating a
row or a deal, look it up by the event's `id` (or the quote's `data.code`) and skip it if it is already there: in
Zapier a **Find** step with "create if not found", in Make a **Search** module before the **Add**.

## Is it really from us?

The tool's webhook address is the key to the door: anyone who has it can send it anything. So:

- **Keep the address secret.** Do not paste it in shared documents; if it leaks, make a new one in the tool, replace
  it in **Settings > Webhooks** and delete the old endpoint.
- **For anything that moves money, read the quote back from the API.** An accepted quote that opens an order should
  not be trusted from the webhook alone: add an HTTP step that reads it from the platform, with an API key that has
  `quotes:read`, and use what the platform answers. A forged event then finds nothing, or the real quote:

  ```http
  GET https://<your app>/api/v1/quotes/{{data.id}}
  Authorization: Bearer cpq_live_…
  ```

  Zapier: **Webhooks by Zapier > GET**. Make: **HTTP > Make a request**. Continue only if `status` is `accepted`.
- Checking the signature itself (`webhook-signature`, see [webhooks.md](webhooks.md#verifying-the-signature)) needs a
  code step that sees the raw body and the headers. It can be done in Zapier's **Code by Zapier** step after a
  **Catch Raw Hook** trigger, or in Make's code module where your plan has it, but it is fragile in these tools; the
  read-back above protects the steps that matter, without code.

## When it stops working

Every delivery, with its answer, is under **Ultime consegne** in **Settings > Webhooks**. A Zap or a scenario that
is turned off answers with an error: the platform retries for 24 hours (see [webhooks.md](webhooks.md#retries)),
then marks the delivery failed, and **Riprova ora** sends it again once the tool is back on.
