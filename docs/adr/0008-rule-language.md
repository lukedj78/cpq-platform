# ADR 0008 — Rule and expression language

- Status: Proposed — decided after the engine spike (F0.4.8)
- Roadmap: F0.3.4

Direction: a single typed expression AST (logic, comparisons, ranges, membership, arithmetic) interpreted by pure code, with three constructs on top: Constraint, Rule, formula (ADR 0003). No `eval`, no `new Function`. Static analysis at publication (types, references, cycles, unreachable rules, contradictions). Propagation on finite domains and numeric intervals; no generic solver unless the spike shows it is needed. To be finalised with the spike results (performance budget: availableValues under 50 ms p95 on 50 attributes and 200 rules).
