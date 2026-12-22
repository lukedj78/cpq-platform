# ADR 0004 — One command layer for every model change

- Status: Accepted (2026-12-19, founder requirement)
- Roadmap: F1.8

## Problem
The model must be editable with maximum flexibility from the visual editor, from eve and from MCP, without any channel bypassing validation or governance.

## Decision
A single catalogue of typed commands (Zod) — add/update/remove Module, attribute, option, Rule, Constraint, formula, price rule — applied to a **draft** (a changeset on a published version). After each command the engine re-validates the draft. Undo/redo work on the changeset. Each command records author and channel (UI, eve, MCP) in the audit log. Publication is a separate, approved step.

## Rationale
Equivalence between UI and conversation is a product promise; one entry point makes it true by construction and keeps the audit complete.

## Trade-offs
Every new model capability needs a command before it reaches the UI or eve; accepted.

## Amendment (2026-12-22): one person alone
Four eyes stay the rule: whoever asked for a review cannot approve it. Where nobody else could (a workspace with a single owner or admin, not banned), that person approves their own review when they say so: the editor asks them to confirm, and the audit entry `model.approved` records `own: true`. A second owner or admin brings the rule back at once. Ids a script uses that are no members (the demo seed's) do not count as people. Luca's choice, so that someone working alone can publish at all.
