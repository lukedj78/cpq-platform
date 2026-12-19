# ADR 0003 — Glossary: Constraint, Rule, Module, Capability

- Status: Accepted (2026-12-19, founder decision)
- Roadmap: F0.3.3

| Term | Definition | Lives in |
| --- | --- | --- |
| Constraint | Condition that must always hold on a configuration. Hard (blocks) or soft (warning). It changes nothing; it says whether a configuration is allowed | engine, versioned model |
| Rule | "If X then Y": when the condition is true it changes the configuration (require, exclude, set default, hide). Has a priority | engine, versioned model |
| Module | Product block that can be activated or removed, carrying its own attributes, Constraints, Rules and prices | metamodel, visual editor node |
| Capability | Platform function enabled per organization (AI, CPQ, API, SDK, MCP), tied to plan and permissions | SaaS layer, checked server-side on UI, API, MCP; never in the engine |

Quantitative resources (load, power, space) are attributes consumed by Constraints, not Capabilities.

Code identifiers use these English names: `Constraint`, `Rule`, `Module`, `Capability`.
