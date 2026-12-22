# ADR 0021 — Quote positions: a draft quote gathers frozen configurations

- Status: Accepted (2026-12-22).
- Roadmap: F5.2.4 (quote with positions: several configurations with quantity and reference); board G13.
  Next: F5.2.5 (extra items), F5.2.6 (reconfigure a position with history).

## Context

Until now a quote froze exactly one configuration (ADR on quotes, migration 0008): the `quotes` row holds the
selections, evaluation, breakdown, price date, version hash and price list version, and the application role can
neither update nor delete it. Board G13 shows a quote with several positions, each a configuration with a quantity,
built up while the quote is a draft and sent to the customer when ready.

## Decision

1. **A position is a frozen configuration.** `quote_positions` holds, for each position, the same snapshot a quote
   held: configuration, product, model version and its sha256, selections, evaluation, breakdown, price date, gross,
   currency, price list version, plus its `number` in the quote and its `quantity`. The engine prices it once when
   it is added, exactly as a quote was priced; the quote page runs the engine again on each position to prove it
   reproducible. Nothing in a position changes later except its quantity while the quote is a draft.
2. **The quote is the header.** The `quotes` row keeps its own snapshot, which is position 1, so every quote issued
   before this ADR and every webhook and PDF that reads it stay valid. Migration 0031 copies each existing quote into
   its position 1. Position 1 cannot be removed.
3. **Draft only.** While a quote has no event (never sent), positions can be added, removed (not position 1) and
   their quantity changed. The database enforces it: row-level policies allow `INSERT`, `DELETE` and `UPDATE
   (quantity)` on a position only while its quote has no row in `quote_events`. Once sent the quote is frozen.
4. **The total is a sum, never stored twice.** The quote's total is the sum of each position's gross times its
   quantity, in integer minor units. Positions must share the quote's currency.

## Consequences

- G13 is the quote's editor (`/app/quotes/[id]/edit`), opened by G4's «Modifica»; the preview and the PDF (G4)
  list every position.
- The list (G5) counts positions and sums them.
- Extra items (F5.2.5) are their own rows, `quote_extras`: a label, an amount of one in minor units written by the
  seller, a quantity and the VAT of the quote's first position; added and removed while the quote is a draft, never
  changed. The quote's net adds them, and their VAT is rounded half up per item. Lines read from a data table come
  with the data tables (D29).
