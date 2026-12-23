import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { packFiles } from "../sectors/export.ts";
import { builtInPackAt, builtInPacks } from "../sectors/packs.ts";
import { compile, validateModel } from "../src/engine.ts";

const root = new URL("../sectors/json/", import.meta.url).pathname;

describe("sector packs are data", () => {
  it.each(Object.entries(packFiles))("%s is committed JSON in sync with its source", (path, text) => {
    expect(JSON.parse(readFileSync(root + path, "utf8"))).toEqual(JSON.parse(text));
  });

  it("models load from the JSON files alone", () => {
    for (const path of Object.keys(packFiles).filter((p) => p.endsWith(".model.json"))) {
      const cm = compile(JSON.parse(readFileSync(root + path, "utf8")));
      expect(validateModel(cm).ok).toBe(true);
    }
  });

  it("engine boundary: no framework or sector imports, no sector vocabulary in src/", () => {
    // ADR 0001 and "agnostic core + Industry Packs": src/ imports only itself and zod,
    // and sector knowledge lives in sectors/ as data.
    const dir = new URL("../src/", import.meta.url).pathname;
    const sectorWords = /finestr|serrament|pergol|tend[ae]\b|vetr|zanzar|infiss/i;
    const errors: string[] = [];
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".ts"))) {
      const text = readFileSync(dir + f, "utf8");
      for (const m of text.matchAll(/from\s+"([^"]+)"/g)) {
        const spec = m[1]!;
        if (!spec.startsWith("./") && spec !== "zod") errors.push(`${f}: imports "${spec}"`);
      }
      text.split("\n").forEach((line, i) => {
        if (sectorWords.test(line)) errors.push(`${f}:${i + 1}: ${line.trim()}`);
      });
    }
    expect(errors).toEqual([]);
  });
});

describe("the price lists a pack brings", () => {
  const lists = builtInPacks.flatMap((b) =>
    b.products.flatMap((p) => p.document.priceLists.map((l) => ({ pack: b.id, l }))),
  );

  it("are for everyone: a tenant never finds a customer it does not have", () => {
    expect(lists.filter(({ l }) => l.customerId !== undefined)).toEqual([]);
  });

  it("say so when their amounts are only examples", () => {
    const awnings = lists.filter(({ pack }) => pack === "tende-pergole");
    expect(awnings.map(({ l }) => l.sample)).toEqual([true, true]);
  });
});

describe("built-in versions a newer one replaced", () => {
  it("stay readable at their version, next to the current one", () => {
    for (const [source, version] of [
      ["tende-pergole", 1],
      ["serramenti", 1],
    ] as const) {
      const old = builtInPackAt(source, version);
      expect(old?.version).toBe(version);
      for (const p of old?.products ?? []) expect(validateModel(compile(p.document.model)).ok).toBe(true);
      const current = builtInPacks.find((b) => b.id === source);
      expect(current && current.version > version).toBe(true);
      expect(builtInPackAt(source, current?.version ?? 0)).toBe(current);
    }
    expect(builtInPackAt("tende-pergole", 1)?.files["tenda_pergola.parts.json"]).toBeTruthy();
    expect(builtInPackAt("tende-pergole", 99)).toBeUndefined();
  });
});
