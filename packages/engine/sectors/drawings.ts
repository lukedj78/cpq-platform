/**
 * The technical drawings the built-in packs come with (F3.8), in the same text a modeler edits on the product's
 * «Disegno» page. Measures follow the 3D parts of the same product, so the two never tell different stories.
 */
import { parseDrawing } from "../src/drawing-text.ts";
import type { DrawingSpec } from "../src/schema.ts";

function drawing(text: string): DrawingSpec {
  const read = parseDrawing(text);
  if (!read.ok) throw new Error(`${read.problem} at "${read.found}"`);
  return read.drawing;
}

/**
 * The window from the room. A leaf's triangle stands on its hinges and points at its handle; the leaf that tilts has
 * a second one standing on the bottom rail. There is no plan: the one the app cuts out of the 3D already shows the
 * wall, the glass and the arc of each leaf, which a drawing schema has no shape for.
 */
export const windowDrawing = drawing(`view elevation larghezza × altezza scale 1:20 {
  rect larghezza × altezza
  if tipologia == "fisso": rect larghezza - 2 * telaio_in_vista × altezza - 2 * telaio_in_vista at center
  if tipologia in ("anta_singola", "due_ante", "vasistas"): rect (larghezza - 2 * telaio_in_vista + 16) / ante × altezza - 2 * telaio_in_vista + 16 at telaio_in_vista - 8, telaio_in_vista - 8 repeat ante every (larghezza - 2 * telaio_in_vista + 16) / ante across
  if tipologia in ("anta_singola", "due_ante", "vasistas"): rect (larghezza - 2 * telaio_in_vista + 16) / ante - 2 * anta_in_vista × altezza - 2 * telaio_in_vista + 16 - 2 * anta_in_vista at telaio_in_vista - 8 + anta_in_vista, telaio_in_vista - 8 + anta_in_vista muted repeat ante every (larghezza - 2 * telaio_in_vista + 16) / ante across
  if tipologia == "scorrevole": rect larghezza / 2 - telaio_in_vista + 38 × altezza - 2 * telaio_in_vista + 16 at telaio_in_vista - 8, telaio_in_vista - 8 repeat 2 every larghezza / 2 - telaio_in_vista - 22 across
  if tipologia == "scorrevole": rect larghezza / 2 - telaio_in_vista + 38 - 2 * anta_in_vista × altezza - 2 * telaio_in_vista + 16 - 2 * anta_in_vista at telaio_in_vista - 8 + anta_in_vista, telaio_in_vista - 8 + anta_in_vista muted repeat 2 every larghezza / 2 - telaio_in_vista - 22 across
  if tipologia in ("anta_singola", "due_ante"): line telaio_in_vista - 8, telaio_in_vista - 8 to telaio_in_vista - 8 + (larghezza - 2 * telaio_in_vista + 16) / ante, altezza / 2 muted
  if tipologia in ("anta_singola", "due_ante"): line telaio_in_vista - 8, altezza - telaio_in_vista + 8 to telaio_in_vista - 8 + (larghezza - 2 * telaio_in_vista + 16) / ante, altezza / 2 muted
  if tipologia == "due_ante": line larghezza - telaio_in_vista + 8, telaio_in_vista - 8 to larghezza / 2, altezza / 2 muted
  if tipologia == "due_ante": line larghezza - telaio_in_vista + 8, altezza - telaio_in_vista + 8 to larghezza / 2, altezza / 2 muted
  if apertura in ("anta_ribalta", "ribalta"): line larghezza - telaio_in_vista + 8 - (larghezza - 2 * telaio_in_vista + 16) / ante, altezza - telaio_in_vista + 8 to larghezza - telaio_in_vista + 8 - (larghezza - 2 * telaio_in_vista + 16) / (2 * ante), telaio_in_vista - 8 muted
  if apertura in ("anta_ribalta", "ribalta"): line larghezza - telaio_in_vista + 8, altezza - telaio_in_vista + 8 to larghezza - telaio_in_vista + 8 - (larghezza - 2 * telaio_in_vista + 16) / (2 * ante), telaio_in_vista - 8 muted
  if tipologia == "scorrevole": line larghezza * 0.85, altezza / 2 to larghezza * 0.65, altezza / 2 accent
  if tipologia == "scorrevole": line larghezza * 0.65 + 60, altezza / 2 - 40 to larghezza * 0.65, altezza / 2 accent
  if tipologia == "scorrevole": line larghezza * 0.65 + 60, altezza / 2 + 40 to larghezza * 0.65, altezza / 2 accent
  if tipologia == "anta_singola" and maniglia != "nessuna": rect 30 × 130 at larghezza - telaio_in_vista - 5 - anta_in_vista / 2, altezza / 2 - 20 solid
  if tipologia == "due_ante" and maniglia != "nessuna": rect 30 × 130 at larghezza / 2 - 15, altezza / 2 - 20 solid
  if tipologia == "vasistas" and maniglia != "nessuna": rect 130 × 30 at larghezza / 2 - 65, telaio_in_vista + anta_in_vista / 2 - 25 solid
  if tipologia == "scorrevole" and maniglia != "nessuna": rect 30 × 130 at larghezza / 2 - 47 + anta_in_vista / 2, altezza / 2 - 20 solid
  if soglia_ribassata: rect larghezza × 20 at mid(bottom) solid
  if zanzariera: rect larghezza + 60 × altezza + 60 at -30, -30 dashed
  if zanzariera: line -30, -30 to larghezza + 30, -30 dashed "zanzariera"
  dimension larghezza, altezza
}`);

/**
 * Awnings and pergolas: the plan with the wall on top and the front below, the elevation from the front. An awning
 * comes down 268 mm every metre (15°), as in 3D; where it hangs is not asked, so its height has no quote.
 */
export const pergolaDrawing = drawing(`view plan larghezza × sporgenza scale 1:50 {
  if montaggio == "parete": rect larghezza + 600 × 200 at -300, -200 muted "parete"
  rect larghezza × sporgenza
  if prodotto in ("pergola_tenda", "pergola_bioclimatica"): rect larghezza - 2 * sezione_montante × sporgenza - 2 * sezione_montante at center
  if prodotto == "pergola_bioclimatica": line sezione_montante, 80 to larghezza - sezione_montante, 80 muted "lamelle" repeat lamelle every 160
  if prodotto in ("pergola_tenda", "pergola_bioclimatica") and campate > 1: rect sezione_montante × sporgenza at passo_montanti, 0 repeat campate - 1 every passo_montanti across
  if prodotto in ("pergola_tenda", "pergola_bioclimatica"): rect sezione_montante × sezione_montante at 0, sporgenza - sezione_montante solid repeat campate + 1 every passo_montanti across
  if montaggio == "autoportante": rect sezione_montante × sezione_montante at 0, 0 solid repeat campate + 1 every passo_montanti across
  if prodotto in ("pergola_tenda", "pergola_bioclimatica") and montante_centrale: rect sezione_montante × sezione_montante at mid(bottom) accent "montante centrale"
  if prodotto in ("tenda_bracci", "tenda_cappottina"): rect larghezza × 230 at 0, 0 solid
  if prodotto in ("tenda_bracci", "tenda_cappottina"): text "cassonetto" at 300, 480 muted
  if prodotto == "tenda_bracci": line 180, 230 to 180, sporgenza - 45 muted repeat bracci every (larghezza - 360) / (bracci - 1) across
  if prodotto in ("tenda_bracci", "tenda_cappottina"): rect larghezza - 120 × 90 at 60, sporgenza - 90
  if prodotto != "pergola_bioclimatica": text "telo" at larghezza / 2, sporgenza / 2 muted
  if led and led_lati has "frontale": line sezione_montante, sporgenza - sezione_montante - 60 to larghezza - sezione_montante, sporgenza - sezione_montante - 60 accent
  if led and led_lati has "laterale_sx": line sezione_montante + 60, sezione_montante to sezione_montante + 60, sporgenza - sezione_montante accent
  if led and led_lati has "laterale_dx": line larghezza - sezione_montante - 60, sezione_montante to larghezza - sezione_montante - 60, sporgenza - sezione_montante accent
  if led: text "LED" at sezione_montante + 120, sporgenza - sezione_montante - 120 accent
  if chiusure and chiusure_lati has "frontale": rect larghezza × 60 at 0, sporgenza dashed
  if chiusure and chiusure_lati has "sinistra": rect 60 × sporgenza at -60, 0 dashed
  if chiusure and chiusure_lati has "destra": rect 60 × sporgenza at larghezza, 0 dashed
  if chiusure: text "chiusure" at sezione_montante + 120, sezione_montante + 240 muted
  dimension larghezza, sporgenza
  if prodotto in ("pergola_tenda", "pergola_bioclimatica") and campate > 1: dimension round(passo_montanti) at sezione_montante / 2, 0
}

view elevation larghezza × if(prodotto in ("tenda_bracci", "tenda_cappottina"), 405 + sporgenza * 0.268, altezza + 180) scale 1:50 {
  if prodotto in ("pergola_tenda", "pergola_bioclimatica"): rect larghezza × 180
  if prodotto in ("pergola_tenda", "pergola_bioclimatica"): rect sezione_montante × altezza at 0, 180 repeat campate + 1 every passo_montanti across
  if prodotto in ("pergola_tenda", "pergola_bioclimatica") and montante_centrale: rect sezione_montante × altezza at (larghezza - sezione_montante) / 2, 180 accent "montante centrale"
  if led and led_lati has "frontale": line sezione_montante, 200 to larghezza - sezione_montante, 200 accent
  if led and led_lati has "frontale": text "LED" at larghezza - sezione_montante - 500, 480 accent
  if chiusure and chiusure_lati has "frontale": rect larghezza - 2 * sezione_montante × altezza at sezione_montante, 180 dashed
  if chiusure and chiusure_lati has "frontale": text "chiusura" at sezione_montante + 120, 480 muted
  if prodotto in ("tenda_bracci", "tenda_cappottina"): rect larghezza × 170 "cassonetto"
  if prodotto in ("tenda_bracci", "tenda_cappottina"): rect larghezza - 160 × sporgenza * 0.268 - 80 at 80, 170 muted "telo"
  if prodotto in ("tenda_bracci", "tenda_cappottina"): rect larghezza - 120 × 70 at 60, 90 + sporgenza * 0.268 solid
  if prodotto in ("tenda_bracci", "tenda_cappottina"): rect larghezza - 160 × 245 at 80, 160 + sporgenza * 0.268 muted
  dimension larghezza
  if prodotto in ("pergola_tenda", "pergola_bioclimatica"): dimension down altezza at 0, 180
}`);

/** PB-300 (board G2): four posts, two against the facade, the louvres across and the central post in the accent. */
export const pb300Drawing = drawing(`view plan larghezza × profondita scale 1:50 {
  if installazione == "addossata": rect larghezza + 600 × 200 at -300, -200 muted "parete"
  if installazione == "incasso": rect 200 × profondita at -200, 0 muted repeat 2 every larghezza + 200 across
  rect larghezza × profondita
  line 120, 175 to larghezza - 120, 175 muted "lamelle" repeat floor(profondita / 350) every 350
  if installazione != "addossata": rect 120 × 120 at 0, 0 solid repeat 2 every larghezza - 120 across
  rect 120 × 120 at 0, profondita - 120 solid repeat 2 every larghezza - 120 across
  if montante_centrale: rect 120 × 120 at mid(bottom) accent "montante centrale · R-07"
  dimension larghezza, profondita
}

view elevation larghezza × 2500 scale 1:50 {
  if installazione == "incasso": rect 200 × 2500 at -200, 0 muted repeat 2 every larghezza + 200 across
  rect larghezza × 180
  rect 120 × 2320 at 0, 180 repeat 2 every larghezza - 120 across
  if montante_centrale: rect 120 × 2320 at (larghezza - 120) / 2, 180 accent "montante centrale · R-07"
  dimension larghezza
}`);
