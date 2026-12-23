/**
 * Industry Packs (ADR 0011, ADR 0017) shipped with the app: ready-made models a tenant can start
 * from. Sector knowledge lives here as data; the engine in src/ never imports it. Each pack is the
 * same set of files an operator uploads from the console (pack.json, models, price lists), and
 * passes the same validatePack in CI (test/pack.test.ts).
 */
import type { DraftDocument } from "../src/commands.ts";
import { type PackManifest, packDraft } from "../src/pack.ts";
import { archivedPackFiles } from "./archive.ts";
import { pb300Model, pb300Parts, pb300PriceList } from "./pb300.ts";
import { pergolaModel, pergolaPriceList } from "./pergola.ts";
import { pergolaParts } from "./pergola-parts.ts";
import { windowModel, windowPriceList2026, windowPriceList2027 } from "./window.ts";
import { windowParts } from "./window-parts.ts";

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

function builtIn(
  manifest: PackManifest,
  content: Record<string, { model: unknown; prices: unknown[]; parts?: unknown }>,
): BuiltInPack {
  const files: Record<string, string> = { "pack.json": json(manifest) };
  const products: IndustryPack[] = [];
  for (const p of manifest.products) {
    const c = content[p.id]!;
    files[p.model] = json(c.model);
    files[p.prices] = json(c.prices);
    if (p.parts) files[p.parts] = json(c.parts);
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
      version: 14,
      description:
        "Finestra e portafinestra con zanzariera opzionale, in 3D nella stanza con profili, vetro e ferramenta veri, con i colori RAL e il prospetto tecnico in scala.",
      products: [
        { id: "finestra", model: "finestra.model.json", prices: "finestra.prices.json", parts: "finestra.parts.json" },
      ],
    },
    {
      finestra: {
        model: windowModel,
        prices: [windowPriceList2026, windowPriceList2027],
        parts: windowParts,
      },
    },
  ),
  builtIn(
    {
      schemaVersion: 1,
      id: "tende-pergole",
      name: "Tende e pergole",
      sector: "Tende e pergole",
      version: 8,
      description:
        "Tende da sole e pergole, e la pergola bioclimatica PB-300, con i colori RAL, la pianta e il prospetto in scala. I prezzi sono di esempio.",
      products: [
        {
          id: "tenda_pergola",
          model: "tenda_pergola.model.json",
          prices: "tenda_pergola.prices.json",
          parts: "tenda_pergola.parts.json",
        },
        { id: "pb_300", model: "pb_300.model.json", prices: "pb_300.prices.json", parts: "pb_300.parts.json" },
      ],
    },
    {
      tenda_pergola: { model: pergolaModel, prices: [pergolaPriceList], parts: pergolaParts },
      pb_300: { model: pb300Model, prices: [pb300PriceList], parts: pb300Parts },
    },
  ),
];

/** Every product of the built-in packs. */
export const industryPacks: IndustryPack[] = builtInPacks.flatMap((p) => p.products);

export const findPack = (id: string) => industryPacks.find((p) => p.id === id);

/** A pack from its files, as an upload carries them. */
function fromFiles(files: Record<string, string>): BuiltInPack {
  const manifest = JSON.parse(files["pack.json"] ?? "{}") as PackManifest;
  const products = manifest.products.map((p) => ({
    id: `${manifest.id}/${p.id}`,
    sector: manifest.id,
    document: packDraft(JSON.parse(files[p.model] ?? "{}"), JSON.parse(files[p.prices] ?? "[]")),
  }));
  return { id: manifest.id, name: manifest.name, sector: manifest.sector, version: manifest.version, files, products };
}

/** Built-in versions a newer one replaced: products made from them still read their parts and their base here. */
export const archivedPacks: BuiltInPack[] = Object.values(archivedPackFiles).map(fromFiles);

/** A built-in pack at one version: the current one, or an archived one. */
export function builtInPackAt(id: string, version: number): BuiltInPack | undefined {
  return [...builtInPacks, ...archivedPacks].find((p) => p.id === id && p.version === version);
}
