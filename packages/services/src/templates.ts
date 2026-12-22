/**
 * A pack's product template can start more than one product in a tenant: the product's code is the template's id, or
 * carries it before a "_" (finestra, finestra_2). Pack updates and the 3D part library find the template from it.
 */
import type { DraftDocument } from "@cpq-platform/engine";

/**
 * The template a product's code comes from, among a pack's: the code itself, or the longest template id it carries
 * before a "_" (finestra_2 → finestra). Null when none fits.
 */
export function templateOf(key: string, templates: string[]): string | null {
  if (templates.includes(key)) return key;
  const fits = templates.filter((t) => key.startsWith(`${t}_`));
  return fits.sort((a, b) => b.length - a.length)[0] ?? null;
}

/** The first code free for a new product from a template: its own id, else id_2, id_3… */
export function freeTemplateKey(template: string, taken: Set<string>): string {
  if (!taken.has(template)) return template;
  let n = 2;
  while (taken.has(`${template}_${n}`)) n++;
  return `${template}_${n}`;
}

/** A pack's template as the product `key`: the model id and the price lists' product are the product's code. */
export function asProduct(d: DraftDocument, key: string): DraftDocument {
  if (d.model.id === key) return d;
  return {
    ...d,
    model: { ...d.model, id: key },
    priceLists: d.priceLists.map((l) => ({ ...l, productId: key })),
  };
}
