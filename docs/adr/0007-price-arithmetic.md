# ADR 0007 — Price arithmetic: fixed-precision decimals, never floating point

- Status: Accepted (2026-12-19, confirmed by the engine spike F0.4; founder approval is the merge of the spike PR)
- Roadmap: F0.3.6, F5.1
- Evidence: [spike/engine/REPORT.md](../../spike/engine/REPORT.md) §Price arithmetic

## Decision
Amounts are integer minor units held as `bigint`; JavaScript `number` is never used for money and no decimal library is needed. Each price line is computed as an exact rational (`amount × quantity / divisor`) and rounded once, with the rounding mode declared in the price list (`halfUp` or `halfEven`). Percent lines apply to the sum of fixed and per-unit lines (no compounding); quantity tiers and VAT are rounded once each. Quantities used for prices are integer expressions in base units (mm, mm²). Amounts cross the engine boundary as strings.

Currency, rounding mode, VAT, validity dates and customer are part of the versioned price list; the engine receives the date in the context and never reads the clock. Every quote stores the model version, the price-list version, the selections and the line-by-line breakdown; recomputing it yields the same total (tested).
