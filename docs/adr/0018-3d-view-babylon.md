# ADR 0018 — 3D view with Babylon.js, driven by the engine's visual description

- Status: Accepted (2026-12-20, Luca approved boards G26 and H10, the plan and the viewer-3d install). Founder request: the 3D view is "il cuore pulsante del lavoro"; Luca moved it from R2 to R1 (roadmap F3.10, #489) and pointed at the Babylon.js templates already in ui-agent.
- Extends: ADR 0011 (agnostic core, industry packs), ADR 0012 (the engine decides), ADR 0016 (quote PDF), ADR 0017 (packs as data).
- Roadmap: F3.10 (#489), tasks #490–#496.

## Context

The engine already has a renderer-neutral output: `describeVisual(cm, selections)` (`packages/engine/src/visual.ts`, from the F0.4 spike) turns a configuration into a `VisualDescription` — a list of parts (`post`, `beam`, `fabric`, `frame`, `sash`…) with their parameters in mm, which parts are still open, and nothing about meshes, materials or cameras. Both repository packs declare a `visual` block (pergola: posts, beams, cassette, arms, fabric, louvres, motor, LED, side closures; window: frame, sashes, glazing, insect screen, threshold). Today the configurator uses it only for the 2D plan of the pergola.

ui-agent, our design system (registry-lock.json), ships a Babylon.js 3D kit:

- `viewer-3d`: a React viewer on `@babylonjs/core` 9.40 — WebGPU with WebGL fallback, studio light and contact shadow, view buttons, keyboard and reduced-motion support, a `fallback` slot, and `snapshot()` returning the frame as a PNG. The scene is built in an `onScene({ scene, camera, engine, studio })` callback.
- `viewer-3d-ar`: AR hand-off (GLB export, QR code).
- Blocks: `product-viewer-01` (a configurator with the model built in code), `quote-01` (3D in the quote step), `configurator-assistant-01` (assistant beside the 3D model), `exploded-view-01` (glTF parts, exploded view), `template-sofa`.

## Decision

1. **Babylon.js through ui-agent's `viewer-3d`.** We install `viewer-3d` (and later `viewer-3d-ar`) from the ui-agent registry into `packages/ui`, as every other ui-agent component, and pin `@babylonjs/core` to the registry's version. The viewer is client-only and loaded lazily, so the configurator's first paint and the engine's timings do not change. No three.js, no second 3D stack.

2. **One input: the `VisualDescription`.** The 3D view never reads selections, the model, prices or rules. It shows what `describeVisual` returns, nothing else; it cannot make a configuration valid or invalid. When `complete` is false, open parts are shown as placeholders, not guessed.

3. **A deterministic scene spec between the engine and Babylon.** A pure function `buildScene(description, partLibrary) → SceneSpec` places every part: primitives, transforms, materials, in metres. It lives in a renderer-neutral package (no Babylon import), runs in Node and is tested with hashes: same description + same library = same `SceneSpec`. Babylon only realises the `SceneSpec`. Pixels may differ between GPUs; the scene does not.

4. **The part library belongs to the industry pack, as data.** The engine stays sector-agnostic (ADR 0011): it knows `part: "post"` only as a string. Each pack product may add `<product>.parts.json`:
   - for each `part`, its placement and geometry from **parametric primitives** (box, cylinder, extruded profile, panel, fabric surface) whose sizes and positions are expressions over the part's own params and index, in the engine's expression AST (ADR 0008), evaluated by a small pure evaluator;
   - optional **GLB assets** for pieces that are not parametric (handle, motor head), referenced by sha256 and scaled or anchored by expressions;
   - a **materials table**: colour codes used by the model (e.g. RAL) → sRGB, roughness, metalness; fabrics → texture asset.
   `validatePack` (ADR 0017) checks the library inside its existing groups, so the console report keeps its shape: `parts.schema` (format: schema, unknown fields, the product it belongs to) and `scene.parts` (engine: every `part` the model can emit has an entry; on every complete configuration of the walks `buildScene` measures every primitive; a colour code with no material is a warning, drawn as a placeholder). The scene hash joins the determinism trace. GLB assets, when they come, widen ADR 0017's "JSON only" rule to `assets/*.glb` and texture images, with limits (no scripts, no external URIs).
   `buildScene` lives in `packages/engine/src/scene.ts`: pure, no renderer import, so the same bar runs in CI and at publish.

5. **Changed parts are highlighted.** A pure diff of two `VisualDescription`s (by node id and index) tells the viewer which parts appeared, disappeared or changed after a choice; the viewer outlines them briefly (no animation under reduced motion).

6. **The quote keeps an image, not a re-render.** At issue time the viewer renders the scene from the pack's default view and `snapshot()` is stored with the quote (bytes + sha256). The PDF (ADR 0016) embeds the stored image, so it stays byte-for-byte reproducible without a GPU on the server.

7. **Fallback.** Where 3D cannot run (`status: unsupported`) or a product has no part library, the configurator shows the 2D drawing (F3.8). 3D is never required to configure or to quote.

## Alternatives

- **three.js / React Three Fiber**: as capable, but ui-agent's kit (studio, snapshot, AR, accessibility) is already on Babylon.js; two stacks would split the design system.
- **Only glTF models per variant**: does not scale to continuous measures (width 2000–7000 mm) and multiplies assets; parametric primitives plus a few GLB pieces do.
- **Server-side rendering**: no GPU in our runtime and no interactivity; kept only as the stored snapshot.
- **Geometry in the engine**: would break the agnostic core and make the engine depend on a renderer.

## Consequences

- A pack author describes 3D once, as data; a new sector needs no engine or renderer code.
- `@babylonjs/core` adds weight to the client bundle, loaded only on pages that show 3D.
- The pack format and `validatePack` grow (parts, materials, binary assets with limits).
- Visual tests: `SceneSpec` hashes in unit tests, one screenshot per pack in the e2e on a fixed view.

## Plan (small pull requests, merged on green CI)

1. This ADR (F3.10.1, #490).
2. Boards of the 3D view in the configurator and the widget, from ui-agent's 3D blocks, for Luca's approval (F3.10.2, #491).
3. Spike: pergola in `viewer-3d` from `describeVisual`, with a hand-written part library (F3.10.3, #492).
4. Part library format, `buildScene`, the *visual* group of `validatePack`; pergola and window libraries (F3.10.4, #493).
5. 3D in the configurator with highlighted changes and the 2D fallback (F3.10.5, #494).
6. 3D in the website widget (F3.10.6, #495).
7. Snapshot stored with the quote and printed in the PDF (F3.10.7, #496).
