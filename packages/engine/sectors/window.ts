/**
 * Product 1 — Serramenti: window / French window (finestra, portafinestra) with optional
 * insect screen module. Numbers are realistic in shape, not taken from a real catalogue.
 */
import { E } from "../src/ast.ts";
import type { ProductModelInput } from "../src/schema.ts";
import { windowDrawing } from "./drawings.ts";
import { MORE_RAL, PLAIN, type RalCode, ralOptions, WOOD } from "./ral.ts";

const opt = (id: string, label: string, description?: string) =>
  description ? { id, label, description } : { id, label };

/** The colours a window comes in with every material but wood. */
export const windowRal: Record<string, RalCode> = { bianco: "9016", avorio: "1013", grigio_7016: "7016" };
/** The RAL colours only painted aluminium takes: a PVC profile is wrapped in film, in a fixed range. */
export const aluminiumRal: Record<string, RalCode> = { ral_9010: "9010", ...MORE_RAL };
export const woodColors = { noce: "#5C3A21", rovere: "#A57C52" };
const ALU_RAL = Object.keys(aluminiumRal);

/**
 * The finishes window hardware comes in, with Hoppe's codes (its Italian price list, 2026-12-22). One table for the sample next to the choice and the 3D material (`hw_<id>`); painted
 * finishes don't shine like metal.
 */
export const hardwareFinishes = {
  argento: { label: "Argento", description: "F1", color: "#C4C6C7", roughness: 0.34, metallic: 0.35 },
  titanio: { label: "Titanio", description: "F9", color: "#A4A6A7", roughness: 0.36, metallic: 0.4 },
  bronzo: { label: "Bronzo", description: "F4", color: "#8C7054", roughness: 0.4, metallic: 0.4 },
  ottone: { label: "Ottone", description: "F3, aspetto oro", color: "#D6BC7C", roughness: 0.28, metallic: 0.45 },
  bianco: { label: "Bianco", description: "F9016", color: "#F1F0EC", roughness: 0.45, metallic: 0 },
  nero: { label: "Nero opaco", description: "F9714M", color: "#2A2B2D", roughness: 0.5, metallic: 0 },
} as const;

const woodOptions = [
  { ...opt("noce", "Noce"), swatch: woodColors.noce, group: WOOD },
  { ...opt("rovere", "Rovere"), swatch: woodColors.rovere, group: WOOD },
];

const profileDepth = E.if(
  E.in("profilo", "pvc_70", "legno_68"),
  70,
  E.if(
    E.in("profilo", "all_65"),
    65,
    E.if(E.in("profilo", "all_75", "legno_78"), 78, E.if(E.in("profilo", "pvc_82"), 82, 90)),
  ),
);

export const windowModel: ProductModelInput = {
  schemaVersion: 1,
  id: "finestra",
  version: 1,
  label: "Finestra / portafinestra",
  // Modules without a toggle are always on: they are the configurator's steps, in the order a customer chooses.
  modules: [
    { id: "tipologia", label: "Tipologia" },
    { id: "materiale", label: "Materiale" },
    { id: "misure", label: "Misure" },
    { id: "vetro_colori", label: "Vetro e colori" },
    { id: "accessori", label: "Accessori" },
    { id: "zanzariera", label: "Zanzariera", toggle: "zanzariera" },
  ],
  attributes: [
    {
      id: "tipologia",
      label: "Tipologia",
      module: "tipologia",
      type: "enum",
      options: [
        opt("anta_singola", "Anta singola", "Una sola anta, fino a 1.100 mm di larghezza"),
        opt("due_ante", "Due ante", "Da 800 a 2.000 mm di larghezza"),
        opt("vasistas", "Vasistas", "Si apre a ribalta, in alto"),
        opt("scorrevole", "Scorrevole", "Da 1.400 mm di larghezza"),
        opt("fisso", "Fisso", "Non si apre"),
      ],
      // The configurator opens on a window already standing (board G27): proposed, not chosen.
      default: "due_ante",
    },
    {
      id: "materiale",
      label: "Materiale",
      module: "materiale",
      type: "enum",
      options: [
        opt("pvc", "PVC", "Isola bene, poca manutenzione"),
        opt("alluminio", "Alluminio", "Profili sottili, molti colori"),
        opt("legno", "Legno", "Caldo, da trattare ogni qualche anno"),
        opt("legno_alluminio", "Legno-alluminio", "Legno dentro, alluminio fuori"),
      ],
      default: "pvc",
    },
    {
      id: "profilo",
      label: "Profilo",
      module: "materiale",
      type: "enum",
      options: [
        opt("pvc_70", "PVC 70 mm"),
        opt("pvc_82", "PVC 82 mm"),
        opt("all_65", "Alluminio 65 mm"),
        opt("all_75", "Alluminio 75 mm"),
        opt("legno_68", "Legno 68 mm"),
        opt("legno_78", "Legno 78 mm"),
        opt("legal_90", "Legno-alluminio 90 mm"),
      ],
    },
    { id: "larghezza", module: "misure", type: "integer", min: 400, max: 3500, label: "Larghezza (mm)", default: 1200 },
    { id: "altezza", module: "misure", type: "integer", min: 400, max: 2800, label: "Altezza (mm)", default: 1400 },
    {
      id: "apertura",
      label: "Apertura",
      module: "tipologia",
      type: "enum",
      options: [
        opt("battente", "Battente"),
        opt("anta_ribalta", "Anta e ribalta"),
        opt("ribalta", "Ribalta"),
        opt("scorrevole", "Scorrevole"),
        opt("fissa", "Fissa"),
      ],
    },
    {
      id: "vetro",
      label: "Vetro",
      module: "vetro_colori",
      type: "enum",
      options: [
        opt("doppio", "Doppio vetro"),
        opt("doppio_be", "Doppio basso emissivo", "Disperde meno calore"),
        opt("triplo", "Triplo vetro", "Il più isolante, serve un profilo da 75 mm"),
        opt("stratificato", "Stratificato di sicurezza"),
      ],
      default: "doppio_be",
    },
    {
      id: "colore_interno",
      label: "Colore interno",
      module: "vetro_colori",
      type: "enum",
      options: [...ralOptions({ ...windowRal, ...aluminiumRal }), ...woodOptions],
      default: "bianco",
    },
    {
      id: "colore_esterno",
      label: "Colore esterno",
      module: "vetro_colori",
      type: "enum",
      options: [
        ...ralOptions({ ...windowRal, ...aluminiumRal }),
        { ...opt("ral_custom", "Altro RAL", "Scrivi tu il codice"), group: PLAIN },
        ...woodOptions,
      ],
      default: "bianco",
    },
    // Asked only for "Altro RAL" (r_ral_codice).
    { id: "ral_codice", label: "Codice RAL", module: "vetro_colori", type: "string" },
    {
      id: "maniglia",
      label: "Maniglia",
      module: "accessori",
      type: "enum",
      options: [
        opt("standard", "Standard"),
        opt("secustik", "Antieffrazione Secustik"),
        opt("chiave", "Con chiave"),
        opt("nessuna", "Nessuna"),
      ],
    },
    // Handle and hinge covers together, so they always match.
    {
      id: "colore_ferramenta",
      label: "Colore ferramenta",
      module: "accessori",
      type: "enum",
      options: Object.entries(hardwareFinishes).map(([id, f]) => ({
        ...opt(id, f.label, f.description),
        swatch: f.color,
      })),
      default: "argento",
    },
    { id: "soglia_ribassata", label: "Soglia ribassata", module: "accessori", type: "boolean", default: false },
    { id: "zanzariera", label: "Zanzariera", module: "accessori", type: "boolean", default: false },
    {
      id: "zanzariera_tipo",
      label: "Tipo di zanzariera",
      type: "enum",
      module: "zanzariera",
      options: [
        opt("rullo_verticale", "A rullo verticale"),
        opt("rullo_laterale", "A rullo laterale"),
        opt("plisse", "Plissé"),
      ],
      // The one that goes on every window that takes a fly screen, at any size.
      default: "plisse",
    },
    {
      id: "zanzariera_colore",
      label: "Colore della zanzariera",
      type: "enum",
      module: "zanzariera",
      options: [opt("bianco", "Bianco"), opt("grigio", "Grigio"), opt("marrone", "Marrone")],
      default: "bianco",
    },
    { id: "quantita", label: "Quantità", module: "misure", type: "integer", min: 1, max: 500, default: 1 },
    { id: "note", label: "Note", module: "accessori", type: "string", required: false },
  ],
  formulas: [
    { id: "area_mm2", label: "Superficie (mm²)", expr: E.mul("larghezza", "altezza"), unit: "mm2" },
    { id: "ante", label: "Numero di ante", expr: E.if(E.in("tipologia", "due_ante", "scorrevole"), 2, 1) },
    {
      id: "peso_vetro_kg_m2",
      label: "Peso del vetro (kg/m²)",
      expr: E.if(E.eq("vetro", "triplo"), 30, E.if(E.eq("vetro", "stratificato"), 25, 20)),
    },
    // kg per sash = area / sashes × glass weight / 1e6 (mm² -> m²)
    {
      id: "peso_anta_kg",
      label: "Peso di un’anta (kg)",
      expr: E.div(E.mul(E.div("area_mm2", "ante"), "peso_vetro_kg_m2"), 1_000_000),
    },
    { id: "profondita_profilo", label: "Profondità del profilo (mm)", expr: profileDepth, unit: "mm" },
    // What is seen of the profiles from the room, as the 3D has them (window-parts.ts): for the elevation.
    {
      id: "telaio_in_vista",
      label: "Telaio in vista (mm)",
      expr: E.if(E.eq("materiale", "alluminio"), 40, E.if(E.in("materiale", "legno", "legno_alluminio"), 56, 48)),
      unit: "mm",
    },
    {
      id: "anta_in_vista",
      label: "Anta in vista (mm)",
      expr: E.if(E.eq("materiale", "alluminio"), 58, E.if(E.in("materiale", "legno", "legno_alluminio"), 80, 70)),
      unit: "mm",
    },
    {
      // Its share of the opening and 8 mm over the frame on each side; two sliding ones run 60 mm over each other.
      id: "larghezza_anta",
      label: "Larghezza di un’anta (mm)",
      expr: E.add(
        E.div(E.add(E.sub("larghezza", E.mul(2, "telaio_in_vista")), 16), "ante"),
        E.if(E.eq("tipologia", "scorrevole"), 30, 0),
      ),
      unit: "mm",
    },
  ],
  constraints: [
    {
      id: "c_profilo_materiale",
      label: "Profilo e materiale",
      severity: "hard",
      message: "Il profilo deve appartenere al materiale scelto",
      expr: E.and(
        E.implies(E.eq("materiale", "pvc"), E.in("profilo", "pvc_70", "pvc_82")),
        E.implies(E.eq("materiale", "alluminio"), E.in("profilo", "all_65", "all_75")),
        E.implies(E.eq("materiale", "legno"), E.in("profilo", "legno_68", "legno_78")),
        E.implies(E.eq("materiale", "legno_alluminio"), E.in("profilo", "legal_90")),
      ),
    },
    {
      id: "c_apertura_tipologia",
      label: "Apertura e tipologia",
      severity: "hard",
      message: "L'apertura dipende dalla tipologia",
      expr: E.and(
        E.implies(E.in("tipologia", "anta_singola", "due_ante"), E.in("apertura", "battente", "anta_ribalta")),
        E.implies(E.eq("tipologia", "vasistas"), E.eq("apertura", "ribalta")),
        E.implies(E.eq("tipologia", "scorrevole"), E.eq("apertura", "scorrevole")),
        E.implies(E.eq("tipologia", "fisso"), E.eq("apertura", "fissa")),
      ),
    },
    {
      id: "c_dimensioni_tipologia",
      label: "Misure per tipologia",
      severity: "hard",
      message: "Misure fuori dai limiti della tipologia",
      expr: E.and(
        E.implies(E.eq("tipologia", "anta_singola"), E.cmp("<=", "larghezza", 1100)),
        E.implies(E.eq("tipologia", "due_ante"), E.and(E.cmp(">=", "larghezza", 800), E.cmp("<=", "larghezza", 2000))),
        E.implies(E.eq("tipologia", "vasistas"), E.and(E.cmp("<=", "larghezza", 1400), E.cmp("<=", "altezza", 1000))),
        E.implies(E.eq("tipologia", "scorrevole"), E.cmp(">=", "larghezza", 1400)),
      ),
    },
    {
      id: "c_altezza_profilo",
      label: "Altezza dei profili",
      severity: "hard",
      message: "I profili sottili reggono al massimo 2400 mm di altezza",
      expr: E.implies(E.in("profilo", "pvc_70", "legno_68", "all_65"), E.cmp("<=", "altezza", 2400)),
    },
    {
      id: "c_triplo_profilo",
      label: "Profilo triplo vetro",
      severity: "hard",
      message: "Il triplo vetro richiede un profilo da almeno 75 mm",
      expr: E.implies(E.eq("vetro", "triplo"), E.cmp(">=", "profondita_profilo", 75)),
    },
    {
      id: "c_peso_anta",
      label: "Peso massimo anta",
      severity: "hard",
      message: "Peso dell'anta oltre i 130 kg sopportati dalla ferramenta",
      expr: E.cmp("<=", "peso_anta_kg", 130),
    },
    {
      id: "c_colore_legno",
      label: "Legno noce o rovere",
      severity: "hard",
      message: "Il legno si fornisce solo tinto noce o rovere",
      expr: E.implies(
        E.eq("materiale", "legno"),
        E.and(E.in("colore_interno", "noce", "rovere"), E.in("colore_esterno", "noce", "rovere")),
      ),
    },
    {
      id: "c_ral_custom",
      label: "RAL all’esterno",
      severity: "hard",
      message: "Questo RAL è disponibile solo con l'alluminio esterno",
      expr: E.implies(
        E.in("colore_esterno", "ral_custom", ...ALU_RAL),
        E.in("materiale", "alluminio", "legno_alluminio"),
      ),
    },
    {
      id: "c_ral_interno",
      label: "RAL all’interno",
      severity: "hard",
      message: "All'interno questo RAL è disponibile solo con l'alluminio",
      expr: E.implies(E.in("colore_interno", ...ALU_RAL), E.eq("materiale", "alluminio")),
    },
    {
      id: "c_maniglia_fisso",
      label: "Fisso senza maniglia",
      severity: "hard",
      message: "Solo il fisso è senza maniglia",
      expr: E.and(
        E.implies(E.eq("tipologia", "fisso"), E.eq("maniglia", "nessuna")),
        E.implies(E.eq("maniglia", "nessuna"), E.eq("tipologia", "fisso")),
      ),
    },
    {
      id: "c_soglia",
      label: "Soglia portafinestra",
      severity: "hard",
      message: "La soglia ribassata è solo per portafinestre (due ante o scorrevole, altezza da 2000 mm)",
      expr: E.implies(
        E.ref("soglia_ribassata"),
        E.and(E.in("tipologia", "due_ante", "scorrevole"), E.cmp(">=", "altezza", 2000)),
      ),
    },
    {
      id: "c_zanzariera_tipologia",
      label: "Zanzariera ammessa",
      severity: "hard",
      message: "Zanzariera non disponibile su vasistas e fisso",
      expr: E.implies(E.in("tipologia", "vasistas", "fisso"), E.not(E.ref("zanzariera"))),
    },
    {
      id: "c_zanzariera_rullo",
      label: "Rullo verticale",
      module: "zanzariera",
      severity: "hard",
      message: "La zanzariera a rullo verticale arriva a 2500 × 1800 mm",
      expr: E.implies(
        E.eq("zanzariera_tipo", "rullo_verticale"),
        E.and(E.cmp("<=", "altezza", 2500), E.cmp("<=", "larghezza", 1800)),
      ),
    },
    {
      id: "c_zanzariera_scorrevole",
      label: "Zanzariera laterale",
      module: "zanzariera",
      severity: "hard",
      message: "Sullo scorrevole la zanzariera è plissé o a rullo laterale",
      expr: E.implies(E.eq("tipologia", "scorrevole"), E.in("zanzariera_tipo", "plisse", "rullo_laterale")),
    },
    {
      id: "s_trasporto",
      label: "Trasporto e posa",
      severity: "soft",
      message: "Misure grandi: verificare trasporto e posa",
      expr: E.not(E.or(E.cmp(">", "larghezza", 2400), E.cmp(">", "altezza", 2500))),
    },
    {
      id: "s_vetro_detrazioni",
      label: "Vetro e detrazioni",
      severity: "soft",
      message: "Il vetro doppio standard può non rispettare la trasmittanza richiesta per le detrazioni",
      expr: E.not(E.eq("vetro", "doppio")),
    },
  ],
  rules: [
    {
      id: "r_vetro_sicurezza",
      label: "Vetro di sicurezza",
      priority: 0,
      when: E.cmp(">", "area_mm2", 3_500_000),
      actions: [{ do: "require", attr: "vetro", values: ["stratificato", "triplo"] }],
      message: "Oltre 3,5 m² serve un vetro di sicurezza (stratificato o triplo)",
    },
    {
      // Proposed too, so a large window is priced before the glass is reached: laminated goes in every profile.
      id: "r_stratificato_default",
      label: "Stratificato proposto",
      priority: 10,
      when: E.cmp(">", "area_mm2", 3_500_000),
      actions: [{ do: "setDefault", attr: "vetro", value: "stratificato" }],
    },
    {
      id: "r_alluminio_colori",
      label: "Colori alluminio",
      priority: 10,
      when: E.eq("materiale", "alluminio"),
      actions: [
        { do: "setDefault", attr: "colore_esterno", value: "grigio_7016" },
        { do: "setDefault", attr: "colore_interno", value: "bianco" },
      ],
    },
    {
      id: "r_legno_colori",
      label: "Colori legno",
      priority: 10,
      when: E.eq("materiale", "legno"),
      actions: [
        { do: "setDefault", attr: "colore_esterno", value: "noce" },
        { do: "setDefault", attr: "colore_interno", value: "noce" },
      ],
    },
    {
      id: "r_apertura_default",
      label: "Apertura proposta",
      priority: 0,
      when: E.in("tipologia", "anta_singola", "due_ante"),
      actions: [{ do: "setDefault", attr: "apertura", value: "anta_ribalta" }],
    },
    // The opening measures (1200 × 1400) fit two sashes and a fixed light: a type with other limits proposes its own, or
    // choosing it would leave a measure empty, with no price and the drawing of the type before.
    {
      id: "r_anta_singola_misure",
      label: "Misure anta singola",
      priority: 0,
      when: E.eq("tipologia", "anta_singola"),
      actions: [{ do: "setDefault", attr: "larghezza", value: 900 }],
    },
    {
      id: "r_vasistas_misure",
      label: "Misure vasistas",
      priority: 0,
      when: E.eq("tipologia", "vasistas"),
      actions: [{ do: "setDefault", attr: "altezza", value: 800 }],
    },
    {
      id: "r_scorrevole_misure",
      label: "Misure scorrevole",
      priority: 0,
      when: E.eq("tipologia", "scorrevole"),
      actions: [{ do: "setDefault", attr: "larghezza", value: 1800 }],
    },
    {
      id: "r_maniglia_default",
      label: "Maniglia proposta",
      priority: 0,
      when: E.not(E.eq("tipologia", "fisso")),
      actions: [{ do: "setDefault", attr: "maniglia", value: "standard" }],
    },
    {
      id: "r_fisso_maniglia",
      label: "Nasconde la maniglia",
      priority: 0,
      when: E.eq("tipologia", "fisso"),
      actions: [
        { do: "hide", attr: "maniglia" },
        { do: "hide", attr: "colore_ferramenta" },
      ],
    },
    {
      id: "r_ral_codice",
      label: "Nasconde codice RAL",
      priority: 0,
      when: E.not(E.eq("colore_esterno", "ral_custom")),
      actions: [{ do: "hide", attr: "ral_codice" }],
    },
    {
      id: "r_soglia_hide",
      label: "Soglia se possibile",
      priority: 0,
      // The condition of c_soglia: a low threshold belongs to a French window, so it is offered only on one.
      when: E.not(E.and(E.in("tipologia", "due_ante", "scorrevole"), E.cmp(">=", "altezza", 2000))),
      actions: [{ do: "hide", attr: "soglia_ribassata" }],
    },
    {
      id: "r_profilo_pvc_default",
      label: "Profilo PVC",
      priority: 0,
      when: E.eq("materiale", "pvc"),
      actions: [{ do: "setDefault", attr: "profilo", value: "pvc_70" }],
    },
    {
      id: "r_profilo_alluminio_default",
      label: "Profilo alluminio",
      priority: 0,
      when: E.eq("materiale", "alluminio"),
      actions: [{ do: "setDefault", attr: "profilo", value: "all_65" }],
    },
    {
      id: "r_profilo_legno_default",
      label: "Profilo legno",
      priority: 0,
      when: E.eq("materiale", "legno"),
      actions: [{ do: "setDefault", attr: "profilo", value: "legno_68" }],
    },
  ],
  visual: {
    kind: "window",
    units: "mm",
    nodes: [
      {
        id: "frame",
        part: "frame",
        params: {
          width: E.ref("larghezza"),
          height: E.ref("altezza"),
          depth: E.ref("profondita_profilo"),
          material: E.ref("materiale"),
          colorInside: E.ref("colore_interno"),
          colorOutside: E.ref("colore_esterno"),
        },
      },
      {
        id: "sash",
        part: "sash",
        repeat: E.ref("ante"),
        when: E.not(E.eq("tipologia", "fisso")),
        params: {
          width: E.div("larghezza", "ante"),
          height: E.ref("altezza"),
          opening: E.ref("apertura"),
          handle: E.ref("maniglia"),
          finish: E.ref("colore_ferramenta"),
        },
      },
      { id: "glazing", part: "glazing", params: { type: E.ref("vetro"), panes: E.if(E.eq("vetro", "triplo"), 3, 2) } },
      {
        id: "insect_screen",
        part: "insect_screen",
        when: E.ref("zanzariera"),
        params: {
          type: E.ref("zanzariera_tipo"),
          color: E.ref("zanzariera_colore"),
          width: E.ref("larghezza"),
          height: E.ref("altezza"),
        },
      },
      {
        id: "threshold",
        part: "threshold",
        when: E.ref("soglia_ribassata"),
        params: { width: E.ref("larghezza"), height: E.lit(20) },
      },
    ],
  },
  drawing: windowDrawing,
};

const m2 = (euroCentsPerM2: number) => ({
  quantity: E.ref("area_mm2"),
  divisor: 1_000_000,
  amount: euroCentsPerM2,
  minimumQuantity: 1_000_000,
});

export const windowPriceList2026 = {
  schemaVersion: 1,
  id: "listino_finestre",
  version: 1,
  productId: "finestra",
  currency: "EUR",
  rounding: "halfUp",
  vatBasisPoints: 2200,
  validFrom: "2026-01-01",
  validTo: "2026-12-31",
  quantityAttr: "quantita",
  tiers: [
    { minQuantity: 10, basisPoints: 500 },
    { minQuantity: 50, basisPoints: 1000 },
  ],
  rules: [
    {
      type: "fixed",
      id: "base_anta_singola",
      label: "Base anta singola",
      when: E.eq("tipologia", "anta_singola"),
      amount: 9000,
    },
    { type: "fixed", id: "base_due_ante", label: "Base due ante", when: E.eq("tipologia", "due_ante"), amount: 14000 },
    { type: "fixed", id: "base_vasistas", label: "Base vasistas", when: E.eq("tipologia", "vasistas"), amount: 8000 },
    {
      type: "fixed",
      id: "base_scorrevole",
      label: "Base scorrevole",
      when: E.eq("tipologia", "scorrevole"),
      amount: 32000,
    },
    { type: "fixed", id: "base_fisso", label: "Base fisso", when: E.eq("tipologia", "fisso"), amount: 5000 },
    { type: "perUnit", id: "mq_pvc", label: "PVC al m²", when: E.eq("materiale", "pvc"), ...m2(21_000) },
    {
      type: "perUnit",
      id: "mq_alluminio",
      label: "Alluminio al m²",
      when: E.eq("materiale", "alluminio"),
      ...m2(29_500),
    },
    { type: "perUnit", id: "mq_legno", label: "Legno al m²", when: E.eq("materiale", "legno"), ...m2(34_000) },
    {
      type: "perUnit",
      id: "mq_legal",
      label: "Legno-alluminio al m²",
      when: E.eq("materiale", "legno_alluminio"),
      ...m2(41_000),
    },
    { type: "perUnit", id: "mq_triplo", label: "Triplo vetro al m²", when: E.eq("vetro", "triplo"), ...m2(6_500) },
    {
      type: "perUnit",
      id: "mq_stratificato",
      label: "Stratificato al m²",
      when: E.eq("vetro", "stratificato"),
      ...m2(4_800),
    },
    {
      type: "fixed",
      id: "maniglia_secustik",
      label: "Maniglia Secustik",
      when: E.eq("maniglia", "secustik"),
      amount: 2_500,
    },
    {
      type: "fixed",
      id: "maniglia_chiave",
      label: "Maniglia con chiave",
      when: E.eq("maniglia", "chiave"),
      amount: 3_500,
    },
    { type: "fixed", id: "soglia", label: "Soglia ribassata", when: E.ref("soglia_ribassata"), amount: 9_000 },
    { type: "fixed", id: "zanzariera_base", label: "Zanzariera", when: E.ref("zanzariera"), amount: 6_000 },
    { type: "perUnit", id: "zanzariera_mq", label: "Zanzariera al m²", when: E.ref("zanzariera"), ...m2(4_000) },
    {
      type: "percent",
      id: "pellicola_legno",
      label: "Pellicola effetto legno",
      when: E.and(
        E.in("materiale", "pvc"),
        E.or(E.in("colore_esterno", "noce", "rovere"), E.in("colore_interno", "noce", "rovere")),
      ),
      basisPoints: 1200,
    },
    {
      type: "percent",
      id: "ral_custom",
      label: "RAL a richiesta",
      when: E.or(E.in("colore_esterno", "ral_custom", ...ALU_RAL), E.in("colore_interno", ...ALU_RAL)),
      basisPoints: 1800,
    },
  ],
};

/** Same catalogue, 2027 price increase (+4% on base and m² prices). */
export const windowPriceList2027 = {
  ...windowPriceList2026,
  version: 2,
  validFrom: "2027-01-01",
  validTo: undefined,
  rules: [
    ...windowPriceList2026.rules,
    { type: "percent", id: "adeguamento_2027", label: "Adeguamento listino 2027", basisPoints: 400 },
  ],
};
