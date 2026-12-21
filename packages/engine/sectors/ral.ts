/**
 * RAL Classic colours the sector packs offer. One table for both the sample next to a choice (`swatch`) and the
 * material of the 3D parts, so the colour chosen is the colour drawn. The hex values are the usual sRGB
 * approximations (https://gist.github.com/lunohodov/1995178): a screen is indicative, the RAL fan is the reference.
 */
export const RAL = {
  "1013": { name: "Bianco perla", color: "#E3D9C7" },
  "6005": { name: "Verde muschio", color: "#114232" },
  "7016": { name: "Grigio antracite", color: "#383E42" },
  "7035": { name: "Grigio luce", color: "#C5C7C4" },
  "7039": { name: "Grigio quarzo", color: "#6B665E" },
  "8017": { name: "Marrone cioccolata", color: "#442F29" },
  "9005": { name: "Nero intenso", color: "#0E0E10" },
  "9006": { name: "Alluminio brillante", color: "#A1A1A0", metallic: 0.6 },
  "9007": { name: "Alluminio grigiastro", color: "#868581", metallic: 0.6 },
  "9010": { name: "Bianco puro", color: "#F1EDE1" },
  "9016": { name: "Bianco traffico", color: "#F1F1EA" },
} as const satisfies Record<string, { name: string; color: string; metallic?: number }>;
export type RalCode = keyof typeof RAL;

/** The two groups a colour choice is shown in. */
export const PLAIN = "Tinte unite";
export const WOOD = "Effetto legno";

/** The RAL colours every structure pack adds to the ones it already had, by option id. */
export const MORE_RAL: Record<string, RalCode> = {
  ral_7035: "7035",
  ral_7039: "7039",
  ral_9006: "9006",
  ral_9007: "9007",
  ral_9005: "9005",
  ral_8017: "8017",
  ral_6005: "6005",
};

/** Options for an enum of RAL colours: { option id: RAL code }. */
export const ralOptions = (ids: Record<string, RalCode>) =>
  Object.entries(ids).map(([id, code]) => ({
    id,
    label: `RAL ${code}`,
    description: RAL[code].name,
    swatch: RAL[code].color,
    group: PLAIN,
  }));

/** The same colours as 3D materials, under the same ids. */
export const ralMaterials = (ids: Record<string, RalCode>, roughness = 0.45) =>
  Object.fromEntries(
    Object.entries(ids).map(([id, code]) => {
      const c: { color: string; metallic?: number } = RAL[code];
      return [id, { color: c.color, roughness, metallic: c.metallic ?? 0.15 }];
    }),
  );
