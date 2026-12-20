/**
 * Writes the built-in sector packs as plain JSON files (sectors/json/<pack>/): the form a pack
 * takes when an operator uploads it, and the only thing the engine sees. The TypeScript files
 * next to it are authoring helpers. Usage: pnpm --filter @cpq-platform/engine export-sectors
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { builtInPacks } from "./packs.ts";

/** "<pack>/<file>" -> file text, for every built-in pack. */
export const packFiles: Record<string, string> = Object.fromEntries(
  builtInPacks.flatMap((p) => Object.entries(p.files).map(([name, text]) => [`${p.id}/${name}`, text])),
);

if (process.argv[1]?.endsWith("export.ts")) {
  const root = new URL("./json/", import.meta.url).pathname;
  for (const [path, text] of Object.entries(packFiles)) {
    mkdirSync(root + path.split("/")[0], { recursive: true });
    writeFileSync(root + path, text);
  }
  console.log(`wrote ${Object.keys(packFiles).length} files to sectors/json/`);
}
