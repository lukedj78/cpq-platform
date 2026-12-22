# ADR 0022 — Quote revisions: a new quote row with the same number

- Status: Accepted (2026-12-22).
- Roadmap: F5.2.6 (reconfigure a position with a new version, with history); board G16.

## Context

A sent quote is frozen (ADR 0021): its positions, extras and prices never change, so its PDF comes out the same
every time. Customers still ask for changes after receiving it, and prices or model versions move on. Board G16
shows the quote's revisions: «Ogni invio crea una revisione: prezzi, versioni dei modelli e PDF restano come
allora». Rev. 1 is superseded, Rev. 2 was sent, Rev. 3 is a draft recalculated with a newer model version.

## Decision

1. **A revision is a quote row.** `quotes` gains `revision` (1 for every existing quote) and `revision_note`. A new
   revision is a new row with the same `number` and `revision + 1`; the unique key becomes
   (organization, number, revision). The earlier rows are never touched, so their prices, versions and PDF stay as
   they were, and everything built on a quote (positions, extras, events, PDF, reproducibility check) works on a
   revision unchanged.
2. **Only the latest revision of a sent quote is revised.** A draft is edited directly (G13); an accepted quote is
   not revised. Sent, declined and expired quotes can be.
3. **The new revision starts as a draft** with the same customer, positions and extras. Two ways, chosen when it is
   created:
   - **Keep the prices**: positions are copied as they were frozen (same version, same price date).
   - **Recalculate**: each position runs the engine again with the same selections on its product's latest
     published version, at today's date and with the customer's current price list. The choices never change; if
     a choice is no longer valid on the new version the revision is refused and the position named, so nothing is
     silently altered. The engine decides, as always: same selections + same version + same date = same price.
   The note says what changed; a recalculation adds «Ricalcolo con <product> v<n>» on its own.
4. **Status.** A revision is «sostituita» (superseded) once a later revision has been sent; until then it keeps its
   own status. The quote list, the customer totals and the configurator counts read only the latest revision of
   each number.
5. **Comparing** two revisions lines up their positions by number: product, model version and amount on each side,
   and the totals.

## Consequences

- Migration 0033: two columns with defaults and the unique key widened. The application running before it keeps
  working: it never sets `revision`, which defaults to 1.
- The quote code stays PR-<year>-<number>; the revision is shown beside it («Rev. 2»).
