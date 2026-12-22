/**
 * What to call an element nobody has named: its code said in words. `r_alluminio_colori` is «Alluminio colori»: the
 * letter in front only told a Rule from a Constraint, and `mm2` is a square measure.
 */
export function spoken(id: string): string {
  const words = id
    .replace(/^[a-z]_(?=[a-z])/, "")
    .replaceAll("_", " ")
    .replace(/\b([mck]?m)([23])\b/g, (_, unit: string, power: string) => unit + (power === "2" ? "²" : "³"));
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The name an element was given, or its code in words. */
export const calledOf = (element: { id: string; label?: string }): string =>
  element.label?.trim() || spoken(element.id);
