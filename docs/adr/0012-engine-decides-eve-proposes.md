# ADR 0012 — The engine decides, eve proposes

- Status: Accepted (2026-12-19, founder: "è importante anche la parte deterministica, non devi mai perdere questo concetto oltre a quella agentica")
- Roadmap: F0.3

## Decision

Allowed values, validity, prices, bill of materials and drawings are computed only by the deterministic engine: same configuration + same model version ⇒ same result, byte for byte. Results carry the model version hash and the engine time.

eve (and any agent via MCP) reads documents, asks questions and **proposes** commands on a draft. A proposal changes nothing until a person accepts it and the engine validates the draft. eve never computes a price or a validity verdict itself, and its answers about a configuration quote the engine's output.

## Consequences

- UI shows engine output in mono with version/hash, and eve proposals in the `ai` colour with their source (DESIGN.md).
- Tests assert determinism (same input, same output) for configure, price, BOM and drawing.
