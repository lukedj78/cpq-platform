# F0.4 — Engine spike report

Date: 2026-12-19 · Roadmap: F0.4.1–F0.4.8 · Master prompt §5, §10 · ADR 0003, 0005, 0007, 0008

Throwaway code that answers one question: does a deterministic, sector-agnostic engine based on
constraint propagation over finite domains and intervals hold up on two real product shapes and
inside the performance budget? **Yes**, with one addition (bounded lookahead) and a short list of
limits below. Nothing here is the production `packages/engine`; it is the evidence for it.

## What was built

| Piece | Where | Notes |
| --- | --- | --- |
| Metamodel (JSON + Zod, `schemaVersion: 1`) | `src/schema.ts` | Product, Module, Attribute (boolean, integer, decimal, quantity, enum, multiEnum, string), Option, Constraint, Rule, Formula, PriceList, PriceRule, visual nodes |
| Typed expression AST + compiler | `src/ast.ts`, `src/compile.ts` | Logic, comparisons, membership, arithmetic, min/max/ceil/floor/abs, if. References resolved to indices, enum literals to bitmasks, types checked. No `eval`, no `new Function` |
| Abstract evaluation | `src/eval.ts` | Three-valued logic and interval arithmetic over domains; with singleton domains it is the concrete evaluator |
| Propagation | `src/narrow.ts`, `src/propagate.ts` | HC4 narrowing, constructive disjunction, per-value shaving with hull, worklist fixpoint ordered by constraint id, bounded singleton lookahead |
| Contract | `src/engine.ts` | `compile`, `validateModel`, `evaluate`, `availableValues` (+ optional `alternatives`), `suggestRepairs` |
| Pricing | `src/price.ts` | bigint minor units, exact rational lines, one rounding per line, list selection by product/date/customer, tiers, VAT |
| Visual description | `src/visual.ts` | Renderer-neutral scene description (`visual/0`) for a future 3D view |
| Sector packs (data) | `sectors/json/serramenti`, `sectors/json/tende-pergole` | Window/French window with insect-screen module; arm awning, drop awning, textile and bioclimatic pergola with LED and side-closure modules. Authored in `sectors/*.ts`, exported to JSON, loaded by the engine as data |

Glossary as ADR 0003: `Constraint` (must always hold, hard or soft, changes nothing), `Rule`
(if/then: require, exclude, setDefault, hide; has a priority), `Module` (optional block with a
boolean toggle; its attributes, constraints and rules are guarded by it), `Capability` (not in
the engine at all).

## Principles kept

- **Deterministic.** Pure functions, no clock (dates come in the price context), no randomness,
  no iteration over object key order: constraints are evaluated sorted by id, selections in
  attribute order. Property test: the same input gives byte-identical output, also when the
  model's constraints, rules and formulas are shuffled (150 runs × 2 models).
- **Sector-agnostic.** `src/` knows nothing about windows or pergolas. Everything sector-specific
  (sizes, profiles, colours, wind classes, prices, visual parts) is JSON in `sectors/json/`. A
  boundary check (`pnpm check-boundaries`, also run as a test) fails if `src/` imports anything
  but `zod` and itself, or contains sector vocabulary. Adding a sector = adding a pack, not code.
- **Explained.** Every excluded option and every narrowed bound carries the constraint or rule
  that removed it and the decided values in play; conflicts carry the failing constraint and
  repair suggestions.

## How resolution works

1. User selections become singleton domains (out-of-domain values and unknown attributes are
   reported; selections inside a module switched off are ignored and reported).
2. **Propagation** to a fixpoint over hard constraints. Each revise: entailment check, HC4
   narrowing (numeric bounds through `+ - * /`, formulas and `if`), then for every enum/boolean
   attribute of the constraint, each value is tried and the constraint narrowed on a copy; failed
   values are dropped and the hull of the survivors is kept for all attributes (this is what
   turns "per typology, width ≤ X" into a real bound once the typology is narrowed).
3. **Lookahead**: one pass of singleton propagation over open enum/boolean attributes (full
   propagation per value, hull of the survivors). Catches dead ends that need several
   constraints together.
4. **Defaults** (rule `setDefault` by priority, then attribute defaults) applied one by one, each
   propagated; a default that no longer fits is rejected and reported. Fast path: defaults with
   plain propagation, one lookahead on the result, exact per-default path only if that fails.
5. **Hide** rules and module activity are read off the result.

`availableValues` reports the choices from the user's selections only (step 1–3); defaults are
proposals shown on top (`source: "default"`), so a default never hides an option the user could
pick. `evaluate` uses selections + defaults: `invalid` (conflict or bad selection) →
`incomplete` (required, active, visible attributes not decided) → `validWithWarnings` (soft
constraints) → `valid`.

## Results

### Budget (§5.3): `availableValues` < 50 ms p95, 50 attributes, 200 rules, Node, no I/O

Full output in `bench/RESULTS.txt` (`pnpm bench`). States are taken from random configuration
walks (0 to all attributes decided), each call timed separately after warm-up. Synthetic models
mix the shapes of the real ones (enum implications, per-option size limits, linear and nonlinear
numeric constraints, disjunctions, defaults) and are generated around a hidden valid
configuration so they are always satisfiable.

| Model | p50 | p95 | p99 | max |
| --- | --- | --- | --- | --- |
| finestra (16 attr, 22 constraints/rules) | 0.18 ms | 2.87 ms | 6.38 ms | 8.1 ms |
| tenda_pergola (18 attr, 28) | 0.08 ms | 0.74 ms | 0.95 ms | 1.3 ms |
| synthetic ×5 (50 attr, 200), with lookahead | 1.1–1.3 ms | **17.8–37.8 ms** | 25–48 ms | 40–71 ms |
| same, without lookahead | 0.6–0.7 ms | 1.5–2.1 ms | 2.0–2.7 ms | 3–5 ms |
| same, `evaluate` | 1.0–1.3 ms | 20.8–38.0 ms | 26–53 ms | 42–75 ms |
| same, `availableValues` with `alternatives: true` | 21–26 ms | 91–115 ms | 122–184 ms | 148–230 ms |

**Budget met**: worst p95 37.8 ms. The cost is almost all lookahead on the first steps of a
configuration (many open values); the core propagation is ~2 ms p95. Alternatives for every
selected attribute (one extra resolution per selection) are **over budget** and must be computed
lazily, for one attribute at a time (when the user opens it).

### Dead ends: "picking only allowed values never leads to an invalid configuration"

`pnpm dead-ends` (random walks, a value the engine allows at every step):

| Model | Without lookahead | With lookahead |
| --- | --- | --- |
| finestra | 2 / 300 walks | **0 / 300** |
| tenda_pergola | 3 / 300 | **0 / 300** |
| synthetic 1–3 (denser than real models) | 19–39 / 60 | 0–2 / 60 |

Per-constraint consistency alone is not enough (example found by the tests: on a pergola, width
> 7 m rules out awnings, pergolas need ≥ 2 m projection, together > 20 m² requires a motor, so a
manual crank must disappear — no single constraint sees it). The bounded lookahead closes this on
both real models. It is still not global consistency: on dense synthetic models ~1–3% of walks
hit a dead end, and the engine then answers with the conflict and repair suggestions. Full
backtrack-free guarantees would need search (a solver); **not needed** for the two products.

### Tests (`pnpm test`, 48 green)

- Window and pergola behaviour: material → profiles, typology → sizes and opening, nonlinear sash
  weight bounding height through formulas (h ≤ 2476 mm for a 3500 mm triple-glazed slider), safety
  glass rule above 3.5 m², wind class vs projection, area > 20 m² → motor, rule `require`
  (sensors motor → wind sensor), hidden attributes, modules on/off/incomplete, multiEnum sides.
- Explanations on exclusions and bounds; conflicts with repair suggestions.
- Pricing: rounding modes, per-m² with minimum area, percent lines, quantity tiers, list selection
  by date and customer, reduced VAT, per-metre LED, reproducibility from a stored snapshot.
- Visual description: parts and counts derived from formulas, incomplete descriptions name what
  is missing.
- Properties (fast-check): determinism (incl. shuffled models), monotonicity of propagation,
  soundness (no value of a valid complete configuration is ever pruned by any subset of it),
  no dead ends on both real models.
- Sector packs: JSON committed and in sync, loaded alone, engine boundary check.

## Price arithmetic (ADR 0007)

Integer minor units as `bigint`, no decimal library. Each line is an exact rational
(`amount × quantity / divisor`) rounded once with the list's mode (`halfUp` or `halfEven`);
percent lines apply to the sum of fixed and per-unit lines (no compounding); tiers and VAT are
rounded once each. Quantities fed to prices must be integer expressions (areas in mm², lengths in
mm); this held naturally for both products. Amounts leave the engine as strings. Recomputing a
quote from its snapshot (model version, list version, selections, context date) gives an
identical breakdown.

## Visual description (for a future 3D render)

`describeVisual(cm, selections)` returns `{ schemaVersion: "visual/0", kind, units: "mm",
complete, unresolved, parts[] }`. The model declares nodes (`part`, optional `when`, optional
`repeat`, `params` as expressions); the engine only evaluates them. Examples: window → frame,
one sash per leaf with opening and handle, glazing with pane count, insect screen; pergola →
posts (count from spans and mounting), beams, louvres (count from projection), fabric, arms
(count from width), motor, LED strip with sides and length, side closures. No meshes, materials
or cameras: a renderer maps `part` + params to geometry. Positions (x/y/z) are left to the
renderer for now; adding a `transform` param per node is the next step if the 3D work needs it.

## Limits found (to carry into F1.4)

1. **multiEnum cardinality** ("at least one side") cannot be shown per option. Add
   `minItems`/`maxItems` to multiEnum attributes and handle them in the engine and UI.
2. **Comparing two enum attributes** (`a == b`) is not supported; not needed by either product.
3. **Strings** only support equality with a literal.
4. **Numeric explanations after lookahead**: a bound narrowed by lookahead has no single
   constraint to blame (reported as `kind: "lookahead"`).
5. **Real decimals** in strict comparisons are relaxed to non-strict (sound, slightly weaker).
6. **Propagation cap**: 50 revisions × constraints per run, flagged `truncated` if hit (never hit
   in tests or benchmarks after fixing an equality bug).
7. **Repair** is a search over dropping one or two user selections. Useful and cheap on these
   models; a true minimal-change repair is not proven. Recommendation: ship "drop these
   selections" suggestions in R1, keep minimal repair a non-goal (§5.3 question 3).
8. Interpretation overhead dominates the profile (generic AST walk, bigint masks). Compiling the
   AST to closures and using `Uint32Array` masks are the obvious optimisations if the budget
   tightens; not needed now.

## Recommendations for the production engine (F1.4)

- Keep the architecture: typed AST, Constraint/Rule/Formula, finite domains + intervals with
  HC4, shaving with hull, bounded lookahead, deterministic ordering. **No generic solver.**
- Make lookahead a deterministic work budget (revisions, not time) so the p95 stays bounded on
  larger models; keep it on by default.
- `alternatives` per attribute on demand, not for all selections at once.
- Defaults are proposals: choices are computed without them.
- Sector packs as data (JSON + Zod) with their own version; the engine boundary check moves to
  `boundaries.json` / `check_boundaries.py` as ADR 0001 says.
- Add `minItems`/`maxItems` on multiEnum; add `transform` to visual nodes when 3D starts.

## Run it

```sh
cd spike/engine
pnpm install
pnpm typecheck && pnpm test
pnpm bench            # full benchmark (~10 min), --quick for 2 seeds
pnpm dead-ends        # dead-end rate; add --no-lookahead to compare
pnpm check-boundaries
pnpm export-sectors   # regenerate sectors/json from sectors/*.ts
```
