# ADR 0007 — Price arithmetic: fixed-precision decimals, never floating point

- Status: Proposed (to confirm in the engine spike)
- Roadmap: F0.3.6, F5.1

Amounts are integers in minor units or fixed-precision decimals; JavaScript `number` is never used for money. Currency, rounding mode and VAT rules are part of the versioned price list. Every quote stores the model and price-list versions and the line-by-line breakdown; recomputing it yields the same total. The library choice (integer minor units vs a decimal library) is settled in the spike (F0.4).
