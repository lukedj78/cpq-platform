# ADR 0023 — Organization data tables, frozen into each model version

- Status: Proposed (2026-12-23).
- Roadmap: F1.1.10 (data tables from Excel), F5.2.5 (extra items read from a data table); boards D18, D19, D29.

## Context

A data table is reference data that rules, formulas and prices read with `lookup(table, column, keys…)`
(F1.1.9): RAL colours with their surcharge, profiles with their weight, delivery zones. Today a table lives only
inside one product's model (`model.tables`), comes from an industry pack, and nobody can see or edit it.

The boards put tables in the catalogue, next to products: a list (D18: "Colori RAL · colori_ral · 213 righe ·
pacchetto Tende"), an editor (D29: typed columns, rows, "Usata da: PB-300, PA-200 · Versionata con PB-300 v4 ·
PA-200 bozza #3") and an import from Excel (D19). One table serves several products, and the board says tables are
"versionate con il modello".

## Decision

1. **The organization owns the table.** `data_tables` (migration 0036) holds one row per table: its name in the
   model (`colori_ral`, snake_case, unique in the organization), a label, the pack it came from, typed columns and
   rows as JSON. A column is `text`, `integer`, `decimal` or `boolean`, may carry a unit, and may be a **key** with
   the match `exact` or `upTo` (`upTo` only on a number). Rows are arrays of cells in column order.
2. **The model keeps a frozen copy.** The engine never reads `data_tables`. Each product draft holds the engine's
   form of the tables it uses (`model.tables`), and publishing freezes it in the version, as today. A published
   version never changes, so a saved configuration or a quote gives the same result whatever happens to the table
   later. Same inputs + same model version = same result.
3. **Saving a table updates the drafts that use it.** "Used" means the draft's model has a table with that name.
   The save applies a `table.update` command to each of those drafts, in the same transaction, with the editor as
   author: it shows in the draft's history, can be undone, and sends a draft in review back to editing like any
   other change. The products get the new rows with their next published version. D29's "Versionata con" lists
   the published versions and drafts that hold the table.
4. **The engine's form.** Key columns become the engine table's keys (text stays text, numbers stay numbers).
   `integer`, `decimal` and `boolean` columns become value columns (a boolean is 1 or 0). `text` columns that are
   not keys stay in the organization's table only: they describe rows for people (D29's "nome"), the engine never
   reads them. Numeric and boolean cells are required, so the engine never meets an empty value; a text cell may be
   empty. The conversion is a pure function: same table, same engine table.
5. **Where tables come from.** Migration 0036 copies the tables already in the organizations' drafts, the most
   recently changed draft winning when two drafts disagree, with the pack of that product. Starting a product from
   a pack adds the pack's tables the organization does not have yet; a table the organization already has keeps
   its rows, and the new draft gets them, so all products read the same data. A new table is created empty or from
   Excel (D19, using the engine's `importTable`).

## Consequences

- One place to change a surcharge; the drafts follow, the published versions do not move until the next publish.
- The engine and the model schema do not change: `lookup` keeps reading `model.tables`.
- Renaming a table's name or a column id would break expressions that read it: the name is fixed at creation and a
  column id cannot change once a draft uses the table. Labels can change freely.
- Removing a row may make saved configurations invalid when their product is republished; D29 warns before it.
