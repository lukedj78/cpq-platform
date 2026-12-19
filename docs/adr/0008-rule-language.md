# ADR 0008 — Rule and expression language

- Status: Accepted (2026-12-19, confirmed by the engine spike F0.4; founder approval is the merge of the spike PR)
- Roadmap: F0.3.4, F0.4.8
- Evidence: [spike/engine/REPORT.md](../../spike/engine/REPORT.md)

## Decision
A single typed expression AST (logic, comparisons, ranges, membership, arithmetic, `min`/`max`/`ceil`/`floor`/`abs`, `if`) stored as JSON and interpreted by pure code, with three constructs on top: Constraint, Rule, Formula (ADR 0003). No `eval`, no `new Function`, no DSL text syntax in R1: the visual editor and eve write the AST through the model commands (ADR 0004).

Resolution is constraint propagation on finite domains and numeric intervals, **no generic solver**:
- HC4 narrowing through arithmetic and formulas, constructive disjunction;
- per-value shaving of enum/boolean attributes with hull of the survivors;
- a bounded singleton lookahead on enum/boolean attributes, as a deterministic work budget;
- deterministic order (constraints by id, selections by attribute order).

Static analysis at publication: types, references, formula cycles, contradictions, dead options, unreachable rules and defaults, always-violated soft constraints.

Defaults are proposals: available values are computed from the user's selections only; defaults are applied on top, in priority order, and rejected with a reason when they no longer fit.

## Spike results
- Budget met: `availableValues` p95 ≤ 37.8 ms on five synthetic models with 50 attributes and 200 rules (core propagation ~2 ms p95; the rest is lookahead). Real models: ≤ 2.9 ms p95.
- Determinism verified by property tests, including shuffled declaration order.
- Without lookahead 1% of random configuration walks on the real models hit a dead end; with lookahead 0 / 600.

## Consequences and open items
- Alternatives for a selected attribute are computed on demand, one attribute at a time (all at once is ~100 ms p95).
- To add in F1.4: `minItems`/`maxItems` on multiEnum; enum-to-enum comparison only if a product needs it.
- Repair (§5.3 question 3) ships as "drop these selections" suggestions; minimal-change repair stays a non-goal.
