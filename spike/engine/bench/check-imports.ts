/**
 * Boundary check (ADR 0001, user principle "agnostic engine, sector data on top"):
 * - src/ imports only relative files and zod: no framework, DB, AI or sector packs;
 * - src/ contains no sector vocabulary: sector knowledge lives in sectors/ as data.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dir = new URL("../src/", import.meta.url).pathname;
const SECTOR_WORDS = /finestr|serrament|pergol|tend[ae]\b|vetr|zanzar|infiss/i;
const errors: string[] = [];
for (const f of readdirSync(dir).filter((x) => x.endsWith(".ts"))) {
  const text = readFileSync(join(dir, f), "utf8");
  for (const m of text.matchAll(/from\s+"([^"]+)"/g)) {
    const spec = m[1]!;
    if (!spec.startsWith("./") && spec !== "zod") errors.push(`${f}: imports "${spec}"`);
    if (spec.includes("sectors")) errors.push(`${f}: imports a sector pack`);
  }
  text.split("\n").forEach((line, i) => {
    if (SECTOR_WORDS.test(line)) errors.push(`${f}:${i + 1}: sector vocabulary in the engine: ${line.trim()}`);
  });
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("engine boundary OK: src/ imports only zod and itself, no sector vocabulary");
