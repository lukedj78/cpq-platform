/**
 * Builds the spike's scenes with the real engine and the pack's real model, checks determinism,
 * times buildScene over random walks, and writes dist/scenes.json for the Babylon page.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { compile, describeVisual, randomWalk } from "../../../packages/engine/src/index.ts";
import { pergolaParts } from "./parts-pergola.ts";
import { buildScene, diffScenes, type SceneSpec } from "./scene.ts";

const root = new URL("../../../", import.meta.url);
const model = JSON.parse(readFileSync(new URL("packages/engine/sectors/json/tende-pergole/tenda_pergola.model.json", root), "utf8"));
const cm = compile(model);

const CONFIGS: Record<string, Record<string, unknown>> = {
  bioclimatica: { prodotto: "pergola_bioclimatica", montaggio: "autoportante", larghezza: 4000, sporgenza: 3500, altezza: 2500, colore_struttura: "grigio_7016", led: true, led_tipo: "bianco_caldo", led_lati: ["frontale", "laterale_sx", "laterale_dx"] },
  bioclimatica_corten: { prodotto: "pergola_bioclimatica", montaggio: "autoportante", larghezza: 5500, sporgenza: 3500, altezza: 2500, colore_struttura: "corten", led: true, led_tipo: "bianco_caldo", led_lati: ["frontale", "laterale_sx", "laterale_dx"] },
  pergola_tenda: { prodotto: "pergola_tenda", montaggio: "parete", larghezza: 6000, sporgenza: 4000, altezza: 2600, colore_struttura: "bianco_9010", copertura: "acrilico", colore_telo: "rigato_blu", chiusure: true, chiusure_tipo: "zip_screen", chiusure_lati: ["sinistra"] },
  tenda_bracci: { prodotto: "tenda_bracci", montaggio: "parete", larghezza: 5000, sporgenza: 3000, colore_struttura: "avorio_1013", copertura: "acrilico", colore_telo: "ecru", sensore_vento: true },
  // Boards of the 3D view (F3.10.2): the PB-300 of the configurator boards, 4000 → 5500, and the widget's white one.
  tavola_g2: { prodotto: "pergola_bioclimatica", montaggio: "autoportante", larghezza: 4000, sporgenza: 3500, altezza: 2500, colore_struttura: "grigio_7016" },
  tavola_g2_5500: { prodotto: "pergola_bioclimatica", montaggio: "autoportante", larghezza: 5500, sporgenza: 3500, altezza: 2500, colore_struttura: "grigio_7016" },
  tavola_widget: { prodotto: "pergola_bioclimatica", montaggio: "autoportante", larghezza: 4000, sporgenza: 3500, altezza: 2500, colore_struttura: "bianco_9010" },
  in_corso: { prodotto: "pergola_tenda", montaggio: "parete", larghezza: 6000, sporgenza: 4000, altezza: 2600, colore_struttura: "bianco_9010", copertura: "acrilico" },
};

const hash = (s: SceneSpec) => createHash("sha256").update(JSON.stringify(s)).digest("hex").slice(0, 16);
const out: Record<string, { selections: unknown; complete: boolean; unresolved: string[]; scene: SceneSpec; hash: string }> = {};
for (const [name, sel] of Object.entries(CONFIGS)) {
  const d = describeVisual(cm, sel as never);
  if ("error" in d) throw new Error(`${name}: ${d.error}`);
  const a = buildScene(d, pergolaParts);
  const b = buildScene(describeVisual(cm, sel as never) as never, pergolaParts);
  if (hash(a) !== hash(b)) throw new Error(`${name}: not deterministic`);
  out[name] = { selections: sel, complete: d.complete, unresolved: d.unresolved, scene: a, hash: hash(a) };
  console.log(`${name.padEnd(20)} ${String(a.meshes.length).padStart(3)} meshes  missing=${a.missing.join(",") || "-"}  complete=${d.complete}  sha=${hash(a)}`);
}
const diff = diffScenes(out.bioclimatica.scene, out.bioclimatica_corten.scene);
console.log(`diff bioclimatica → corten 5500: +${diff.added.length} -${diff.removed.length} ~${diff.changed.length}`);

// Random walks: every complete configuration must build without missing parts; time it.
let walks = 0, missing = 0, worst = 0, complete = 0;
const times: number[] = [];
for (let k = 0; k < 300; k++) {
  const w = randomWalk(cm, 1000 + k);
  if (w.deadEnd) continue;
  const sel = w.steps[w.steps.length - 1].selections as never;
  const d = describeVisual(cm, sel);
  if ("error" in d) continue;
  if (d.complete) complete++;
  const t0 = performance.now();
  const s = buildScene(d, pergolaParts);
  const dt = performance.now() - t0;
  times.push(dt);
  worst = Math.max(worst, dt);
  walks++;
  if (s.missing.length) {
    missing++;
    if (missing <= 3) console.log("missing", s.missing, JSON.stringify(sel));
  }
}
times.sort((x, y) => x - y);
console.log(`walks=${walks} complete=${complete} with-missing=${missing} buildScene p95=${times[Math.floor(times.length * 0.95)]?.toFixed(3)} ms worst=${worst.toFixed(3)} ms`);

mkdirSync(new URL("../dist/", import.meta.url), { recursive: true });
writeFileSync(new URL("../dist/scenes.json", import.meta.url), JSON.stringify({ scenes: out, diff }, null, 1));
