# ADR 0020 — Organization price lists: versioned adjustments the engine applies

- Status: Accepted (2026-12-22). Founder choice on the card «Dove vivono i listini delle pagine D30 e D31?»:
  «Listini dell'organizzazione».
- Roadmap: F5.1.5 (VAT and currencies), F5.1.6 (price lists per customer and validity); boards D30, D31, G7.

## Context

Each product version carries its own price lists (`document.priceLists`, ADR 0007): the rules that
turn a configuration into lines. The boards D30 and D31 show price lists that span products ("Listino
base 2027 · 4 prodotti", "Rivenditori 2027 · −35 % sul base", "Export CH · cambio fisso 0,94"), with
their own validity, currency, rounding and the customers they apply to. Changing them must not need a
new version of every product.

## Decision

1. **Two layers.** The product's price list stays in the model version: it says *how* a product is
   priced. An **organization price list** says *at what terms*: a percentage on the product's price,
   an optional fixed exchange rate to another currency, the rounding, the VAT rate, its validity and
   whom it applies to (everyone, or only the customers it is assigned to: `customers.price_list_id`). It never holds product rules, so it stays
   sector-agnostic.
2. **Versioned and immutable once published**, like model versions: a draft is edited, publishing
   freezes a version (`price_list_versions`), a later change is a new version. A list may start from
   another list ("parte da"): the percentages compose, and the published version stores the resolved
   terms, so a quote never depends on a list that changed later.
3. **The engine applies it, the service picks it.** `selectOrgPriceList(lists, { date, assigned })`
   and `applyOrgPriceList(breakdown, list)` are pure engine functions: the most specific list wins
   (the list assigned to the customer when valid on the date, else the lists for everyone; then the latest `validFrom`; then the highest version; then the id),
   and each line is adjusted and converted as an exact rational and rounded once with the list's mode.
   Same inputs (selections, model version, date, customer, list version) → same result.
4. **The quote records the list version** it was priced with (`quotes.price_list_version_id`) and the
   breakdown names it, so the quote page can run the engine again and prove the quote reproducible.
5. **No list, no change.** With no organization list valid for the date and customer, the product's own
   price applies, as today: existing quotes and products keep their prices.

## Consequences

- A migration adds `price_lists` and `price_list_versions` (tenant tables under RLS, versions append-only
  for the app role) and `quotes.price_list_version_id`.
- The configurator, the widget and the quote pass date and customer as today; the service loads the
  published versions and hands them to the engine.
- Approval thresholds and per-customer commercial terms (G7 R2) stay out: they come with F5.3.2.
