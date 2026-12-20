# ADR 0017 — Industry packs uploaded as data, with strong validation

- Status: Accepted (2026-12-20, Luca approved boards and plan). Founder request: "dalla console carico un nuovo pacchetto come dato, senza rilasci", with validation "sia in formato che in congruenza del dato stesso", and "non si deve spaccare l'applicazione quando viene usato il pacchetto".
- Extends: ADR 0011 (agnostic core, industry packs). Boards: P6, P9, P27–P30.

## Context

Today a pack is TypeScript in `packages/engine/sectors/`, exported to JSON, registered in `packs.ts` and checked by `sectors.test.ts`. Adding a sector needs a pull request and a release, although the engine does not change. About ten sectors are coming (bikes, cars, furniture, sofas…).

## Decision

1. **Format.** A pack is a `.zip` (or folder) of JSON only: `pack.json` (id, name, sector, version, description, products) and, per product, `<product>.model.json` and `<product>.prices.json`. Anything else in the archive is refused. Limits: 5 MB, 20 products, the engine's own size limits per model.
2. **One validator, in the engine, sector-agnostic.** `validatePack(files, { seed })` lives in `packages/engine` and returns a report: each finding has a level (error, warning), a check id, the file and JSON path, a message and a hint. It is pure and deterministic: same files + same engine version = same report. The repository's own packs go through the same function in CI, so there is one bar, not two.
3. **The checks, in four groups.** A version can be published only with zero errors; warnings are confirmed by the operator at publish.
   - *Format*: readable archive, valid JSON, strict schemas for `pack.json`, models (`ProductModelSchema`) and price lists (`PriceListSchema`), unique ids, size limits.
   - *Data coherence*: every attribute, option, module and formula referenced by constraints, rules, formulas and price lines exists; defaults and ranges inside their domain; price lists valid in time and in currency; options without a price are reported (warning).
   - *Engine*: `compile` and `validateModel` pass; the empty configuration is consistent; 500 seeded random walks per product reach a complete configuration with no dead end (a dead end is an error, with an example); every complete configuration gets a price without throwing; rules that never fire and options that are never allowed are reported (warning); the whole run is executed twice and must give the same hash. The engine reads no clock, so the time budget (p95 under 50 ms) is measured by the service that runs the validator.
   - *Application*: the same path a tenant takes, run in memory: the pack product becomes a draft (`DraftDocumentSchema`, `checkDraft` publishable), is configured and priced. No database writes.
4. **Storage and lifecycle.** Migration `0014`: `industry_pack` (id, sector, name) and `industry_pack_version` (pack, version, files as JSONB, sha256, engine version, report, status `draft | published | withdrawn`, who and when). Platform tables, written only by platform owners through the console; every action goes to the platform audit log. A published version is immutable. Withdrawing hides it from new tenants only.
5. **Re-check at publish and at every engine release.** Publish runs the validator again with the current engine. A CI job re-validates every published version against a new engine and fails the release if one breaks; nothing is unpublished automatically.
6. **Tenants get copies.** Starting a product from a pack copies the draft into the tenant, as today, and records the version it came from (`products.source_pack`). A new pack version never changes an existing tenant product. The catalogue offers the latest published version of each pack. The packs in the repository stay in code as published v1 (validated in CI) until the database holds a version of the same pack: from then on the database decides, and an upload must raise the version.

The engine still imports no sector code and no sector words (the boundary test stays).

## Plan (small pull requests, merged on green CI)

1. Boards P6, P9, P27–P30 and this ADR (this PR).
2. Engine: `validatePack` (`packages/engine/src/pack.ts`) with the four groups and the report type; the repository packs and a broken copy of a real pack per check run through it in CI (`test/pack.test.ts`).
3. Database: migration 0014, services to upload, validate, publish and withdraw, with audit entries; seed of the two existing packs.
4. Console: P6 list and P27 upload with the report (P28).
5. Console: P9 detail, publish (P29) and withdraw (P30); onboarding and "new product from pack" read published versions from the database.
6. CI: re-validate published packs on every engine change.
