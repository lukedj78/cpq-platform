# Spike F3.10.3 — pergola in 3D from `describeVisual` (Babylon.js)

Throwaway code (ADR 0018, issue #492). Question: can the engine's `VisualDescription`, plus a part library shipped as pack data, drive a Babylon.js scene that is deterministic up to the pixels, without the engine learning anything about 3D?

**Answer: yes.** Five configurations of the real "Tende e pergole" model render with ui-agent's viewer-3d studio; the scene spec is identical run after run; 300 random walks all build with no missing part.

![Four configurations](shots/bioclimatica.png)

| | |
| --- | --- |
| ![](shots/bioclimatica_corten-highlight-bioclimatica.png) | ![](shots/pergola_tenda.png) |
| ![](shots/tenda_bracci.png) | ![](shots/in_corso.png) |

Top: bioclimatic pergola, free-standing, RAL 7016, 21 louvres. Then: width 4000 → 5500 and Corten, the new bay highlighted from the scene diff; wall-mounted pergola with an acrylic cloth and a zip screen on the left; folding-arm awning with wind sensor; the same pergola while the cloth colour is still open (the cloth is a placeholder, not a guess).

## What was built

- `src/scene.ts` — `buildScene(description, library) → SceneSpec` and `diffScenes`. Pure TypeScript, no Babylon import. Evaluates the library's expressions (the engine's AST, ADR 0008) over the part params; rounds to 0.1 mm so the hash is stable.
- `src/parts-pergola.ts` — the part library as the pack would ship it: vars (`W`, `P`, `H`, bays, post section), a backdrop wall, and primitives for post, beam, louvre, cassette, folding arm, fabric, motor, LED strip and side closures; a materials table (RAL and cloth colours → sRGB, roughness, alpha, emissive).
- `src/page.ts` — realises a `SceneSpec` with `@babylonjs/core` 9.40 and ui-agent's `viewer-3d-studio.ts` (copied from the registry for the spike only), highlight layer for added parts, edges for pending ones, `toDataURL` snapshot.
- `src/scene-cli.ts` — runs the real engine on the real model, checks determinism, times random walks, writes `dist/scenes.json`. `render.mjs` screenshots each scene with headless Chromium (SwiftShader WebGL).

```
pnpm install --ignore-workspace
node --experimental-transform-types src/scene-cli.ts
./node_modules/.bin/esbuild src/page.ts --bundle --minify --format=esm --outfile=dist/page.js && cp page.html dist/
node render.mjs
```

## Findings

1. **The engine needs no change.** `describeVisual` already gives everything except layout, and layout belongs in the library. 300 seeded walks: 300 complete configurations, 0 parts the library could not draw.
2. **Fast.** `buildScene` p95 0.46 ms, worst 1 ms (the engine budget is 50 ms). Rebuilding the whole scene on every choice is fine; no incremental update needed in R1.
3. **Deterministic where it matters.** Same selections → same `SceneSpec` sha256 (checked twice per configuration). Pixels depend on the GPU; the quote stores the snapshot (ADR 0018 §6).
4. **The library needs a little more than the description gives:**
   - references to other nodes (`front_beam.length`, `side_beam.n`, `cassette.present`) and ordered fallbacks (`W` = front beam, else cassette, else cloth width) — added as `vars`;
   - a primitive-level `repeat` (louvres per bay);
   - the mounting type is not in the pergola's visual block; the spike infers "wall" from posts only at the front. **Proposal:** the pack adds `mount` to the post params, so the library does not infer.
5. **ui-agent's studio fits furniture, not 13 m structures.** Its floor is 14 × 14 m and its contact shadow is meant for a sofa base; for a pergola only the posts should get one (done in the spike). Product task: a `floorSize` option, or scale the studio by the bounds.
6. **Bundle.** Babylon with tree-shaken imports: 2.4 MB minified for the page (≈ 600 kB gzip). Lazy-loaded only where 3D shows (ADR 0018 §1).
7. **Gaps for the product library format:** fabric patterns need face UVs (the striped cloth shows as plain blue here); curved parts (drop-arm cassette, hood awning) need an extruded profile or a GLB; arms are hidden under the cloth at this slope.

## Next

Boards of the 3D view in the configurator and widget (#491), then the library format and `validatePack` *visual* group (#493).
