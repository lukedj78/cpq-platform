/** A snake_case id (the engine's id format) from a human label: "Porta sezionale" → "porta_sezionale". */
export function toKey(label: string): string {
  const k = label
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return /^[a-z]/.test(k) ? k : k ? `x_${k}` : "";
}
