/**
 * Product 2 — Tende da sole e pergole: one model covering folding-arm awning, drop awning
 * (cappottina), textile pergola and bioclimatic (louvred) pergola, with lighting and side
 * closure modules. A different sector shape from windows: structural counts derived by
 * formulas, multiEnum sides, module toggles.
 */
import { E } from "../src/ast.ts";
import type { ProductModelInput } from "../src/schema.ts";
import { pergolaDrawing } from "./drawings.ts";
import { MORE_RAL, type RalCode, ralOptions } from "./ral.ts";

/** Choices with the names the configurator shows. */
const named = (...xs: [string, string][]) => xs.map(([id, label]) => ({ id, label }));
/** A measure in millimetres, typed in whole numbers. */
const mm = (min: number, max: number) => ({ type: "quantity" as const, unit: "mm", integer: true, min, max });
const TENDE = ["tenda_bracci", "tenda_cappottina"] as const;
const PERGOLE = ["pergola_tenda", "pergola_bioclimatica"] as const;

/** The structure's RAL colours, all at the same price. */
export const structureRal: Record<string, RalCode> = {
  bianco_9010: "9010",
  avorio_1013: "1013",
  grigio_7016: "7016",
  ...MORE_RAL,
};
export const corten = "#7B3D22";
export const fabricColors = { ecru: "#E7DDC4", grigio: "#8F9497", rigato_blu: "#2D4B7A", antracite: "#35383C" };

export const pergolaModel: ProductModelInput = {
  schemaVersion: 1,
  id: "tenda_pergola",
  version: 1,
  label: "Tende da sole e pergole",
  // The steps of the configurator (board G26): one per module, in this order; the two toggled modules
  // show up only once their switch is on.
  modules: [
    { id: "prodotto", label: "Prodotto" },
    { id: "dimensioni", label: "Dimensioni" },
    { id: "struttura", label: "Struttura" },
    { id: "copertura", label: "Copertura" },
    { id: "colore", label: "Colore" },
    { id: "accessori", label: "Accessori" },
    { id: "montaggio", label: "Montaggio" },
    { id: "illuminazione", label: "Illuminazione LED", toggle: "led" },
    { id: "chiusure_laterali", label: "Chiusure laterali", toggle: "chiusure" },
  ],
  attributes: [
    {
      id: "prodotto",
      label: "Prodotto",
      module: "prodotto",
      type: "enum",
      options: [
        {
          id: "tenda_bracci",
          label: "Tenda a bracci",
          description: "Telo avvolgibile su bracci estensibili, a parete",
        },
        {
          id: "tenda_cappottina",
          label: "Tenda a cappottina",
          description: "Arco richiudibile, per finestre e vetrine",
        },
        {
          id: "pergola_tenda",
          label: "Pergola con telo",
          description: "Struttura con telo scorrevole impacchettabile",
        },
        { id: "pergola_bioclimatica", label: "Pergola bioclimatica", description: "Lamelle in alluminio orientabili" },
      ],
      // The configurator opens on a pergola already standing (board G26): proposed values, not choices.
      default: "pergola_bioclimatica",
    },
    { id: "quantita", label: "Quantità", module: "prodotto", type: "integer", min: 1, max: 50, default: 1 },
    { id: "larghezza", label: "Larghezza", module: "dimensioni", ...mm(1000, 13000), default: 4000 },
    { id: "sporgenza", label: "Profondità", module: "dimensioni", ...mm(600, 7000), default: 3500 },
    { id: "altezza", label: "Altezza", module: "dimensioni", ...mm(1800, 3500), default: 2500 },
    {
      id: "montaggio",
      label: "Tipo di installazione",
      module: "struttura",
      type: "enum",
      options: [
        { id: "parete", label: "Addossata", description: "Fissata alla facciata" },
        { id: "soffitto", label: "A soffitto", description: "Fissata a un solaio o a una trave" },
        { id: "autoportante", label: "Autoportante", description: "4 montanti, nessun fissaggio a parete" },
      ],
    },
    {
      id: "classe_vento",
      label: "Resistenza al vento",
      module: "struttura",
      type: "enum",
      options: named(["classe_1", "Classe 1"], ["classe_2", "Classe 2"], ["classe_3", "Classe 3"]),
      default: "classe_2",
    },
    { id: "montante_centrale", label: "Montante centrale", module: "struttura", type: "boolean" },
    {
      id: "copertura",
      label: "Copertura",
      module: "copertura",
      type: "enum",
      options: named(
        ["acrilico", "Telo acrilico"],
        ["poliestere_pvc", "Telo poliestere PVC"],
        ["screen", "Telo screen"],
        ["lamelle_alluminio", "Lamelle in alluminio"],
      ),
      default: "lamelle_alluminio",
    },
    {
      id: "colore_telo",
      label: "Colore telo",
      module: "copertura",
      type: "enum",
      options: named(
        ["ecru", "Ecrù"],
        ["grigio", "Grigio"],
        ["rigato_blu", "Rigato blu"],
        ["antracite", "Antracite"],
      ).map((o) => ({ ...o, swatch: fabricColors[o.id as keyof typeof fabricColors] })),
    },
    {
      id: "colore_struttura",
      label: "Colore struttura",
      module: "colore",
      type: "enum",
      options: [
        ...ralOptions(structureRal),
        {
          id: "corten",
          label: "Corten",
          description: "Effetto acciaio ossidato",
          swatch: corten,
          group: "Finiture speciali",
        },
      ],
      default: "grigio_7016",
    },
    {
      id: "comando",
      label: "Comando",
      module: "accessori",
      type: "enum",
      options: named(
        ["arganello", "Arganello manuale"],
        ["motore_radio", "Motore radiocomandato"],
        ["motore_sensori", "Motore con sensori"],
      ),
    },
    { id: "sensore_vento", label: "Sensore vento", module: "accessori", type: "boolean", default: false },
    { id: "led", label: "Illuminazione LED", module: "accessori", type: "boolean", default: false },
    { id: "chiusure", label: "Chiusure laterali", module: "accessori", type: "boolean", default: false },
    {
      id: "led_tipo",
      label: "Tipo di luce",
      type: "enum",
      module: "illuminazione",
      options: named(["bianco_caldo", "Bianco caldo"], ["rgb", "RGB"]),
      default: "bianco_caldo",
    },
    {
      id: "led_lati",
      label: "Lati illuminati",
      type: "multiEnum",
      module: "illuminazione",
      options: named(
        ["frontale", "Frontale"],
        ["laterale_sx", "Laterale sinistro"],
        ["laterale_dx", "Laterale destro"],
      ),
    },
    {
      id: "chiusure_tipo",
      label: "Tipo di chiusura",
      type: "enum",
      module: "chiusure_laterali",
      options: named(["zip_screen", "Zip screen"], ["vetrate_scorrevoli", "Vetrate scorrevoli"]),
    },
    {
      id: "chiusure_lati",
      label: "Lati chiusi",
      type: "multiEnum",
      module: "chiusure_laterali",
      options: named(["frontale", "Frontale"], ["sinistra", "Sinistra"], ["destra", "Destra"]),
    },
    {
      id: "posa",
      label: "Montaggio",
      module: "montaggio",
      type: "enum",
      options: [
        { id: "incluso", label: "Montaggio incluso", description: "Posa in opera dei nostri installatori" },
        { id: "escluso", label: "Solo fornitura", description: "Il materiale arriva pronto da montare" },
      ],
      default: "incluso",
    },
  ],
  formulas: [
    { id: "area_mm2", label: "Superficie (mm²)", expr: E.mul("larghezza", "sporgenza"), unit: "mm2" },
    { id: "campate", label: "Numero di campate", expr: E.fn("ceil", E.div("larghezza", 4500)) },
    {
      id: "montanti",
      label: "Numero di montanti",
      expr: E.if(E.eq("montaggio", "autoportante"), E.mul(2, E.add("campate", 1)), E.add("campate", 1)),
    },
    {
      id: "sezione_montante",
      label: "Sezione dei montanti (mm)",
      expr: E.if(E.eq("prodotto", "pergola_bioclimatica"), 150, 120),
      unit: "mm",
    },
    {
      id: "passo_montanti",
      label: "Passo dei montanti (mm)",
      expr: E.div(E.sub("larghezza", "sezione_montante"), "campate"),
      unit: "mm",
    },
    { id: "bracci", label: "Numero di bracci", expr: E.fn("max", 2, E.fn("ceil", E.div("larghezza", 3000))) },
    { id: "lamelle", label: "Numero di lamelle", expr: E.fn("floor", E.div("sporgenza", 160)) },
    {
      id: "perimetro_led_mm",
      label: "Lunghezza dei LED (mm)",
      expr: E.add(
        E.if(E.has("led_lati", "frontale"), "larghezza", 0),
        E.mul(
          E.add(E.if(E.has("led_lati", "laterale_sx"), 1, 0), E.if(E.has("led_lati", "laterale_dx"), 1, 0)),
          "sporgenza",
        ),
      ),
    },
  ],
  constraints: [
    {
      id: "c_tende_larghezza",
      label: "Larghezza tende",
      severity: "hard",
      message: "Le tende arrivano a 7 m di larghezza",
      expr: E.implies(E.in("prodotto", ...TENDE), E.cmp("<=", "larghezza", 7000)),
    },
    {
      id: "c_cappottina",
      label: "Misure cappottina",
      severity: "hard",
      message: "La cappottina arriva a 4000 × 1600 mm e si monta a parete",
      expr: E.implies(
        E.eq("prodotto", "tenda_cappottina"),
        E.and(E.cmp("<=", "larghezza", 4000), E.cmp("<=", "sporgenza", 1600), E.eq("montaggio", "parete")),
      ),
    },
    {
      id: "c_bracci_sporgenza",
      label: "Sporgenza dei bracci",
      severity: "hard",
      message: "Bracci: sporgenza fino a 4000 mm e almeno 300 mm meno della larghezza",
      expr: E.implies(
        E.eq("prodotto", "tenda_bracci"),
        E.and(E.cmp("<=", "sporgenza", 4000), E.cmp("<=", E.add("sporgenza", 300), "larghezza")),
      ),
    },
    {
      id: "c_pergola_dimensioni",
      label: "Misure minime pergole",
      severity: "hard",
      message: "Le pergole partono da 2000 × 2000 mm",
      expr: E.implies(
        E.in("prodotto", ...PERGOLE),
        E.and(E.cmp(">=", "sporgenza", 2000), E.cmp(">=", "larghezza", 2000)),
      ),
    },
    {
      id: "c_bioclimatica_sporgenza",
      label: "Sporgenza lamelle",
      severity: "hard",
      message: "Le lamelle coprono al massimo 6000 mm",
      expr: E.implies(E.eq("prodotto", "pergola_bioclimatica"), E.cmp("<=", "sporgenza", 6000)),
    },
    {
      id: "c_autoportante",
      label: "Pergole autoportanti",
      severity: "hard",
      message: "Solo le pergole sono autoportanti",
      expr: E.implies(E.eq("montaggio", "autoportante"), E.in("prodotto", ...PERGOLE)),
    },
    {
      id: "c_soffitto",
      label: "Montaggio a soffitto",
      severity: "hard",
      message: "A soffitto si monta solo la tenda a bracci",
      expr: E.implies(E.eq("montaggio", "soffitto"), E.eq("prodotto", "tenda_bracci")),
    },
    {
      id: "c_copertura",
      label: "Copertura e prodotto",
      severity: "hard",
      message: "Copertura non compatibile con il prodotto",
      expr: E.and(
        E.implies(E.eq("prodotto", "pergola_bioclimatica"), E.eq("copertura", "lamelle_alluminio")),
        E.implies(E.eq("prodotto", "pergola_tenda"), E.in("copertura", "poliestere_pvc", "acrilico")),
        E.implies(E.in("prodotto", ...TENDE), E.in("copertura", "acrilico", "poliestere_pvc", "screen")),
      ),
    },
    {
      id: "c_motore_area",
      label: "Motore oltre 20 m²",
      severity: "hard",
      message: "Oltre 20 m² serve un motore",
      expr: E.implies(E.cmp(">", "area_mm2", 20_000_000), E.in("comando", "motore_radio", "motore_sensori")),
    },
    {
      id: "c_bioclimatica_motore",
      label: "Motore bioclimatica",
      severity: "hard",
      message: "La bioclimatica è solo motorizzata",
      expr: E.implies(E.eq("prodotto", "pergola_bioclimatica"), E.not(E.eq("comando", "arganello"))),
    },
    {
      id: "c_vento",
      label: "Sporgenza e vento",
      severity: "hard",
      message: "Sporgenza oltre il limite della classe di resistenza al vento",
      expr: E.implies(
        E.in("prodotto", ...TENDE),
        E.and(
          E.implies(E.eq("classe_vento", "classe_3"), E.cmp("<=", "sporgenza", 3000)),
          E.implies(E.eq("classe_vento", "classe_2"), E.cmp("<=", "sporgenza", 3500)),
        ),
      ),
    },
    {
      id: "c_cappottina_vento",
      label: "Vento e cappottina",
      severity: "hard",
      message: "La cappottina arriva alla classe 2",
      expr: E.implies(E.eq("prodotto", "tenda_cappottina"), E.in("classe_vento", "classe_1", "classe_2")),
    },
    {
      id: "c_sensore_motore",
      label: "Sensore e motore",
      severity: "hard",
      message: "Il sensore vento richiede un motore",
      expr: E.implies(E.ref("sensore_vento"), E.not(E.eq("comando", "arganello"))),
    },
    {
      id: "c_led_pergole",
      label: "LED solo su pergole",
      severity: "hard",
      message: "I LED sono disponibili solo sulle pergole",
      expr: E.implies(E.ref("led"), E.in("prodotto", ...PERGOLE)),
    },
    {
      id: "c_led_lati",
      label: "Almeno un lato LED",
      module: "illuminazione",
      severity: "hard",
      message: "Scegliere almeno un lato per i LED",
      expr: E.or(E.has("led_lati", "frontale"), E.has("led_lati", "laterale_sx"), E.has("led_lati", "laterale_dx")),
    },
    {
      id: "c_chiusure_pergole",
      label: "Chiusure per pergole",
      severity: "hard",
      message: "Le chiusure laterali sono solo per pergole",
      expr: E.implies(E.ref("chiusure"), E.in("prodotto", ...PERGOLE)),
    },
    {
      id: "c_chiusure_lati",
      label: "Almeno un lato chiuso",
      module: "chiusure_laterali",
      severity: "hard",
      message: "Scegliere almeno un lato da chiudere",
      expr: E.or(
        E.has("chiusure_lati", "frontale"),
        E.has("chiusure_lati", "sinistra"),
        E.has("chiusure_lati", "destra"),
      ),
    },
    {
      id: "c_vetrate_altezza",
      label: "Altezza vetrate",
      module: "chiusure_laterali",
      severity: "hard",
      message: "Le vetrate scorrevoli arrivano a 3000 mm",
      expr: E.implies(E.eq("chiusure_tipo", "vetrate_scorrevoli"), E.cmp("<=", "altezza", 3000)),
    },
    {
      id: "c_corten",
      label: "Colore corten",
      severity: "hard",
      message: "Il corten è solo per la bioclimatica",
      expr: E.implies(E.eq("colore_struttura", "corten"), E.eq("prodotto", "pergola_bioclimatica")),
    },
    {
      id: "s_sensore_consigliato",
      label: "Sensore consigliato",
      severity: "soft",
      message: "Con classe 1 e sporgenza oltre 3 m è consigliato il sensore vento",
      expr: E.not(
        E.and(
          E.in("prodotto", ...TENDE),
          E.eq("classe_vento", "classe_1"),
          E.cmp(">", "sporgenza", 3000),
          E.not(E.ref("sensore_vento")),
        ),
      ),
    },
    {
      id: "s_campata",
      label: "Verifica statica",
      severity: "soft",
      message: "Pergola a telo oltre 9 m: verifica statica",
      expr: E.not(E.and(E.eq("prodotto", "pergola_tenda"), E.cmp(">", "larghezza", 9000))),
    },
  ],
  rules: [
    {
      // A pergola stands on its own by default (board G26); an awning goes on the wall.
      id: "r_pergola_autoportante",
      label: "Montaggio pergole",
      priority: 0,
      when: E.in("prodotto", ...PERGOLE),
      actions: [{ do: "setDefault", attr: "montaggio", value: "autoportante" }],
    },
    {
      id: "r_tende_parete",
      label: "Montaggio tende",
      priority: 0,
      when: E.in("prodotto", ...TENDE),
      actions: [{ do: "setDefault", attr: "montaggio", value: "parete" }],
    },
    {
      // Proposed, not forced: a width typed after the switch was turned off must not leave a dead end.
      id: "r_montante_centrale",
      label: "Montante consigliato",
      priority: 0,
      when: E.and(E.in("prodotto", ...PERGOLE), E.cmp(">", "larghezza", 3600), E.cmp("==", "campate", 1)),
      actions: [{ do: "setDefault", attr: "montante_centrale", value: true }],
      message: "Consigliato oltre 3.600 mm di larghezza",
    },
    {
      id: "r_montante_non_serve",
      label: "Montante non serve",
      priority: 0,
      when: E.not(E.and(E.in("prodotto", ...PERGOLE), E.cmp(">", "larghezza", 3600), E.cmp("==", "campate", 1))),
      actions: [{ do: "setDefault", attr: "montante_centrale", value: false }],
    },
    {
      id: "r_tende_montante",
      label: "Tende senza montante",
      priority: 0,
      when: E.in("prodotto", ...TENDE),
      actions: [{ do: "hide", attr: "montante_centrale" }],
    },
    {
      id: "r_motore_sensori",
      label: "Motore con sensori",
      priority: 0,
      when: E.eq("comando", "motore_sensori"),
      actions: [{ do: "require", attr: "sensore_vento", values: [true] }],
    },
    {
      id: "r_tende_altezza",
      label: "Tende senza altezza",
      priority: 0,
      when: E.in("prodotto", ...TENDE),
      actions: [{ do: "hide", attr: "altezza" }],
    },
    {
      id: "r_lamelle_telo",
      label: "Lamelle senza telo",
      priority: 0,
      when: E.eq("copertura", "lamelle_alluminio"),
      actions: [{ do: "hide", attr: "colore_telo" }],
    },
    {
      id: "r_bioclimatica_comando",
      label: "Comando bioclimatica",
      priority: 10,
      when: E.eq("prodotto", "pergola_bioclimatica"),
      actions: [{ do: "setDefault", attr: "comando", value: "motore_radio" }],
    },
    {
      id: "r_pergola_tenda_copertura",
      label: "Telo della pergola",
      priority: 0,
      when: E.eq("prodotto", "pergola_tenda"),
      actions: [{ do: "setDefault", attr: "copertura", value: "poliestere_pvc" }],
    },
    {
      id: "r_tende_copertura",
      label: "Telo delle tende",
      priority: 0,
      when: E.in("prodotto", ...TENDE),
      actions: [{ do: "setDefault", attr: "copertura", value: "acrilico" }],
    },
    {
      id: "r_comando_default",
      label: "Comando proposto",
      priority: 0,
      when: E.in("prodotto", ...TENDE, "pergola_tenda"),
      actions: [{ do: "setDefault", attr: "comando", value: "motore_radio" }],
    },
  ],
  visual: {
    kind: "shading",
    units: "mm",
    nodes: [
      {
        id: "post",
        part: "post",
        when: E.in("prodotto", ...PERGOLE),
        repeat: E.ref("montanti"),
        params: {
          height: E.ref("altezza"),
          section: E.if(E.eq("prodotto", "pergola_bioclimatica"), 150, 120),
          color: E.ref("colore_struttura"),
        },
      },
      {
        id: "centre_post",
        part: "centre_post",
        when: E.and(E.in("prodotto", ...PERGOLE), E.eq("montante_centrale", true)),
        params: {
          height: E.ref("altezza"),
          section: E.if(E.eq("prodotto", "pergola_bioclimatica"), 150, 120),
          color: E.ref("colore_struttura"),
        },
      },
      {
        id: "front_beam",
        part: "beam",
        when: E.in("prodotto", ...PERGOLE),
        params: { length: E.ref("larghezza"), color: E.ref("colore_struttura") },
      },
      {
        id: "side_beam",
        part: "beam",
        when: E.in("prodotto", ...PERGOLE),
        repeat: E.add("campate", 1),
        params: { length: E.ref("sporgenza"), color: E.ref("colore_struttura") },
      },
      {
        id: "cassette",
        part: "cassette",
        when: E.in("prodotto", ...TENDE),
        params: { length: E.ref("larghezza"), color: E.ref("colore_struttura"), mount: E.ref("montaggio") },
      },
      {
        id: "arm",
        part: "folding_arm",
        when: E.eq("prodotto", "tenda_bracci"),
        repeat: E.ref("bracci"),
        params: { length: E.ref("sporgenza"), color: E.ref("colore_struttura") },
      },
      {
        id: "fabric",
        part: "fabric",
        when: E.not(E.eq("copertura", "lamelle_alluminio")),
        params: {
          width: E.ref("larghezza"),
          projection: E.ref("sporgenza"),
          material: E.ref("copertura"),
          color: E.ref("colore_telo"),
          style: E.ref("prodotto"),
        },
      },
      {
        id: "louvre",
        part: "louvre",
        when: E.eq("prodotto", "pergola_bioclimatica"),
        repeat: E.ref("lamelle"),
        params: { length: E.div("larghezza", "campate"), width: E.lit(160), color: E.ref("colore_struttura") },
      },
      {
        id: "motor",
        part: "motor",
        when: E.not(E.eq("comando", "arganello")),
        params: { control: E.ref("comando"), windSensor: E.ref("sensore_vento") },
      },
      {
        id: "led_strip",
        part: "led_strip",
        when: E.ref("led"),
        params: { type: E.ref("led_tipo"), sides: E.ref("led_lati"), lengthMm: E.ref("perimetro_led_mm") },
      },
      {
        id: "side_closure",
        part: "side_closure",
        when: E.ref("chiusure"),
        params: { type: E.ref("chiusure_tipo"), sides: E.ref("chiusure_lati"), height: E.ref("altezza") },
      },
    ],
  },
  drawing: pergolaDrawing,
};

const m2 = (cents: number) => ({
  quantity: E.ref("area_mm2"),
  divisor: 1_000_000,
  amount: cents,
  minimumQuantity: 4_000_000,
});

export const pergolaPriceList = {
  schemaVersion: 1,
  id: "listino_tende_pergole",
  version: 1,
  productId: "tenda_pergola",
  currency: "EUR",
  rounding: "halfEven",
  vatBasisPoints: 2200,
  validFrom: "2026-01-01",
  quantityAttr: "quantita",
  sample: true,
  rules: [
    {
      type: "fixed",
      id: "montante_centrale",
      label: "Montante centrale",
      when: E.and(E.in("prodotto", ...PERGOLE), E.eq("montante_centrale", true)),
      amount: 42_000,
    },
    {
      type: "fixed",
      id: "base_bracci",
      label: "Tenda a bracci",
      when: E.eq("prodotto", "tenda_bracci"),
      amount: 38_000,
    },
    {
      type: "fixed",
      id: "base_cappottina",
      label: "Tenda a cappottina",
      when: E.eq("prodotto", "tenda_cappottina"),
      amount: 24_000,
    },
    {
      type: "fixed",
      id: "base_pergola_tenda",
      label: "Pergola a telo",
      when: E.eq("prodotto", "pergola_tenda"),
      amount: 120_000,
    },
    {
      type: "fixed",
      id: "base_bioclimatica",
      label: "Pergola bioclimatica",
      when: E.eq("prodotto", "pergola_bioclimatica"),
      amount: 290_000,
    },
    { type: "perUnit", id: "mq_tende", label: "Tenda al m²", when: E.in("prodotto", ...TENDE), ...m2(5_500) },
    {
      type: "perUnit",
      id: "mq_pergola_tenda",
      label: "Pergola a telo al m²",
      when: E.eq("prodotto", "pergola_tenda"),
      ...m2(14_000),
    },
    {
      type: "perUnit",
      id: "mq_bioclimatica",
      label: "Bioclimatica al m²",
      when: E.eq("prodotto", "pergola_bioclimatica"),
      ...m2(39_000),
    },
    { type: "fixed", id: "motore_radio", label: "Motore radio", when: E.eq("comando", "motore_radio"), amount: 42_000 },
    {
      type: "fixed",
      id: "motore_sensori",
      label: "Motore con sensori",
      when: E.eq("comando", "motore_sensori"),
      amount: 61_000,
    },
    { type: "fixed", id: "sensore_vento", label: "Sensore vento", when: E.ref("sensore_vento"), amount: 12_500 },
    {
      type: "perUnit",
      id: "led_metro",
      label: "LED al metro",
      when: E.ref("led"),
      quantity: E.ref("perimetro_led_mm"),
      divisor: 1000,
      amount: 4_900,
    },
    {
      type: "fixed",
      id: "led_rgb",
      label: "Centralina RGB",
      when: E.and(E.ref("led"), E.eq("led_tipo", "rgb")),
      amount: 18_000,
    },
    {
      type: "fixed",
      id: "chiusure_zip",
      label: "Chiusure zip screen",
      when: E.and(E.ref("chiusure"), E.eq("chiusure_tipo", "zip_screen")),
      amount: 85_000,
    },
    {
      type: "fixed",
      id: "chiusure_vetrate",
      label: "Chiusure a vetrate",
      when: E.and(E.ref("chiusure"), E.eq("chiusure_tipo", "vetrate_scorrevoli")),
      amount: 210_000,
    },
    {
      type: "percent",
      id: "corten",
      label: "Finitura corten",
      when: E.eq("colore_struttura", "corten"),
      basisPoints: 1500,
    },
  ],
};
