# ADR 0011 — Agnostic core, industry packs

- Status: Accepted (2026-12-19, founder decision: "configuratori agnostici di base, poi riferimenti specifici ai settori merceologici")
- Roadmap: F0.3, F1.9

## Decision

The engine (`packages/engine`) and the metamodel contain no industry concept. Windows, awnings, pergolas or wardrobes are models built from the same primitives (Module, attribute, Rule, Constraint, formula, price item, data table, drawing schema).

What is typical of an industry ships as an **industry pack**: a versioned bundle of Modules, product templates, data tables and typical Rules, installed into a tenant. After installation the content belongs to the tenant and is edited like anything else. Packs never ship code.

First packs: Awnings and pergolas (demo tenant), Windows and doors (Serramenti).

Generic R1 features that came from industry research stay generic: multi-position quotes with extra items, declarative 2D drawing, data tables imported from Excel, configuration code from the widget.

## Consequences

- A feature request phrased in one industry's terms is translated into a generic primitive before it reaches the engine; if that is impossible, it goes into a pack as data.
- Pack format and install/upgrade are part of the engine contract and are tested like it.
