/**
 * Industry Packs (ADR 0011, ADR 0017) shipped with the app: ready-made models a tenant can start
 * from. Sector knowledge lives here as data; the engine in src/ never imports it. Each pack is the
 * same set of files an operator uploads from the console (pack.json, models, price lists), and
 * passes the same validatePack in CI (test/pack.test.ts).
 */
import type { DraftDocument } from "../src/commands.ts";
import { type PackManifest, packDraft } from "../src/pack.ts";
import { pergolaModel, pergolaPriceList } from "./pergola.ts";
import { windowModel, windowPriceList2026, windowPriceList2027, windowPriceListDealer } from "./window.ts";

export interface IndustryPack {
  /** Stable id: pack/product. */
  id: string;
  sector: string;
  document: DraftDocument;
}

export interface BuiltInPack {
  id: string;
  name: string;
  sector: string;
  version: number;
  /** The pack as files, exactly what sectors/json holds and what an upload would carry. */
  files: Record<string, string>;
  products: IndustryPack[];
}

const json = (x: unknown) => `${JSON.stringify(x, null, 2)}\n`;

function builtIn(manifest: PackManifest, content: Record<string, { model: unknown; prices: unknown[] }>): BuiltInPack {
  const files: Record<string, string> = { "pack.json": json(manifest) };
  const products: IndustryPack[] = [];
  for (const p of manifest.products) {
    const c = content[p.id]!;
    files[p.model] = json(c.model);
    files[p.prices] = json(c.prices);
    products.push({ id: `${manifest.id}/${p.id}`, sector: manifest.id, document: packDraft(c.model, c.prices) });
  }
  return { id: manifest.id, name: manifest.name, sector: manifest.sector, version: manifest.version, files, products };
}

export const builtInPacks: BuiltInPack[] = [
  builtIn(
    {
      schemaVersion: 1,
      id: "serramenti",
      name: "Serramenti",
      sector: "Serramenti",
      version: 2,
      description: "Finestra e portafinestra con zanzariera opzionale.",
      products: [{ id: "finestra", model: "finestra.model.json", prices: "finestra.prices.json" }],
    },
    { finestra: { model: windowModel, prices: [windowPriceList2026, windowPriceList2027, windowPriceListDealer] } },
  ),
  builtIn(
    {
      schemaVersion: 1,
      id: "tende-pergole",
      name: "Tende e pergole",
      sector: "Tende e pergole",
      version: 1,
      description: "Tenda a pergola.",
      products: [{ id: "tenda_pergola", model: "tenda_pergola.model.json", prices: "tenda_pergola.prices.json" }],
    },
    { tenda_pergola: { model: pergolaModel, prices: [pergolaPriceList] } },
  ),
];

/** Every product of the built-in packs. */
export const industryPacks: IndustryPack[] = builtInPacks.flatMap((p) => p.products);

export const findPack = (id: string) => industryPacks.find((p) => p.id === id);
