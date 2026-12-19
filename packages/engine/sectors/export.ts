/**
 * Writes the sector packs as plain JSON: this is the form a model takes in storage and
 * the only thing the engine sees. The TypeScript files next to it are authoring helpers.
 * Usage: pnpm --filter @cpq-platform/engine export-sectors
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { pergolaModel, pergolaPriceList } from "./pergola.ts";
import { windowModel, windowPriceList2026, windowPriceList2027, windowPriceListDealer } from "./window.ts";

export const packs = {
  "serramenti/finestra.model.json": windowModel,
  "serramenti/finestra.prices.json": [windowPriceList2026, windowPriceList2027, windowPriceListDealer],
  "tende-pergole/tenda_pergola.model.json": pergolaModel,
  "tende-pergole/tenda_pergola.prices.json": [pergolaPriceList],
};

if (process.argv[1]?.endsWith("export.ts")) {
  const root = new URL("./json/", import.meta.url).pathname;
  for (const [path, data] of Object.entries(packs)) {
    mkdirSync(root + path.split("/")[0], { recursive: true });
    writeFileSync(root + path, `${JSON.stringify(data, null, 2)}\n`);
  }
  console.log(`wrote ${Object.keys(packs).length} files to sectors/json/`);
}
