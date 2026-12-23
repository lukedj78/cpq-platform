/**
 * Industry packs as data (ADR 0011, ADR 0017). A pack is a set of JSON files: pack.json and, per
 * product, a model and its price lists. validatePack() is the one bar every pack must clear, the
 * ones in the repository and the ones uploaded from the platform console alike. It never throws:
 * whatever the files contain, the answer is a report.
 *
 * Pure and deterministic like the rest of the engine: no I/O, no clock (the date comes in), no
 * randomness (the walks use a seeded generator). Same files + same engine = same report.
 */

import { z } from "zod";
import { checkDraft, commandsFor, type DraftDocument, DraftDocumentSchema, emptyDraft, replay } from "./commands.ts";
import type { CompiledModel } from "./compile.ts";
import { compile, evaluate, validateModel } from "./engine.ts";
import { price } from "./price.ts";
import { buildScene, type PartLibrary, PartLibrarySchema, partsOfModel } from "./scene.ts";
import { type PriceList, PriceListSchema, ProductModelSchema, type Selections } from "./schema.ts";
import { migrateModel } from "./schema-migrations.ts";
import { describeVisual } from "./visual.ts";
import { randomWalk } from "./walk.ts";

// ---------------------------------------------------------------------------------------------
// Format

const fileName = z.string().regex(/^[a-z0-9][a-z0-9_.-]*\.json$/, "file names are lowercase .json, no folders");

export const PackManifestSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: z.string().regex(/^[a-z][a-z0-9-]*$/, "pack ids are kebab-case"),
    name: z.string().min(1).max(80),
    sector: z.string().min(1).max(80),
    version: z.number().int().min(1),
    description: z.string().max(500).optional(),
    products: z
      .array(
        z
          .object({
            id: z.string().regex(/^[a-z][a-z0-9_]*$/, "ids are snake_case"),
            model: fileName,
            prices: fileName,
            /** The product's part library for the 3D view (ADR 0018): optional. */
            parts: fileName.optional(),
          })
          .strict(),
      )
      .min(1)
      .max(20),
  })
  .strict();
export type PackManifest = z.infer<typeof PackManifestSchema>;

export const PACK_MANIFEST = "pack.json";

/** Limits that keep one pack from slowing down the app for everyone. */
export const PACK_LIMITS = {
  totalBytes: 5 * 1024 * 1024,
  attributes: 300,
  optionsPerAttribute: 200,
  logic: 2000, // constraints + rules + formulas
  priceListsPerProduct: 20,
  priceRulesPerList: 2000,
} as const;

// ---------------------------------------------------------------------------------------------
// Report

export type PackCheckGroup = "format" | "coherence" | "engine" | "application";

/** Every check, in report order. The list is fixed so reports of different packs line up. */
export const PACK_CHECKS = [
  ["format", "files.json"],
  ["format", "files.expected"],
  ["format", "manifest.schema"],
  ["format", "model.schema"],
  ["format", "prices.schema"],
  ["format", "ids.match"],
  ["format", "limits"],
  ["format", "parts.schema"],
  ["coherence", "model.references"],
  ["coherence", "model.unique_ids"],
  ["coherence", "prices.references"],
  ["coherence", "prices.validity"],
  ["coherence", "prices.quantity"],
  ["engine", "model.consistent"],
  ["engine", "model.reachable"],
  ["engine", "walks.no_dead_end"],
  ["engine", "walks.complete"],
  ["engine", "walks.priced"],
  ["engine", "determinism"],
  ["engine", "scene.parts"],
  ["application", "draft.document"],
  ["application", "draft.replay"],
  ["application", "draft.check"],
  ["application", "draft.quote"],
] as const satisfies readonly (readonly [PackCheckGroup, string])[];
export type PackCheckId = (typeof PACK_CHECKS)[number][1];

export interface PackFinding {
  level: "error" | "warning";
  group: PackCheckGroup;
  check: PackCheckId;
  /** Stable code for the UI to translate; `message` is the English text for logs and CI. */
  code: string;
  message: string;
  file?: string;
  /** JSON path inside the file, e.g. rules[3].when */
  path?: string;
  params?: Record<string, string | number>;
}

export interface PackCheck {
  id: PackCheckId;
  group: PackCheckGroup;
  status: "passed" | "failed" | "warning" | "skipped";
}

export interface PackProductSummary {
  id: string;
  label: string;
  attributes: number;
  formulas: number;
  constraints: number;
  rules: number;
  modules: number;
  priceLists: number;
}

export interface PackWalkSummary {
  product: string;
  walks: number;
  deadEnds: number;
  incomplete: number;
  priced: number;
}

export interface PackReport {
  /** True when no finding is an error: the version may be published. */
  ok: boolean;
  pack?: { id: string; name: string; sector: string; version: number; description?: string };
  products: PackProductSummary[];
  checks: PackCheck[];
  findings: PackFinding[];
  walks: PackWalkSummary[];
  /** Hash of everything the engine computed: equal across runs, or determinism fails. */
  fingerprint: string;
}

export interface ValidatedProduct {
  id: string;
  /** The draft a tenant receives when starting a product from this pack. */
  document: DraftDocument;
}

export interface ValidatePackOptions {
  /** ISO date the price lists are checked against (the engine never reads the clock). */
  date: string;
  /** Random walks per product. Default 500. */
  walks?: number;
  seed?: number;
}

// ---------------------------------------------------------------------------------------------
// The pack → draft step, shared with the app (sectors/packs.ts, services)

/**
 * A draft keys its price lists by id, while a pack may carry several versions of one list (the
 * engine picks by date and customer). In the draft each later version gets its own id.
 */
function distinctIds(lists: DraftDocument["priceLists"]): DraftDocument["priceLists"] {
  const seen = new Set<string>();
  return lists.map((l) => {
    const id = seen.has(l.id) ? `${l.id}_v${l.version}` : l.id;
    seen.add(id);
    return { ...l, id };
  });
}

/** The draft a tenant starts from: the model and its price lists, without the visual description. */
export function packDraft(model: unknown, priceLists: unknown[]): DraftDocument {
  const parsed = DraftDocumentSchema.parse({ model, priceLists });
  // The visual description comes along (command visual.set): the 3D view and the 2D drawing draw from it.
  return { ...parsed, priceLists: distinctIds(parsed.priceLists) };
}

// ---------------------------------------------------------------------------------------------
// Helpers

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

function zodFindings(err: z.ZodError, base: Pick<PackFinding, "group" | "check" | "file">, prefix = ""): PackFinding[] {
  return err.issues.slice(0, 20).map((i) => ({
    ...base,
    level: "error" as const,
    code: "schema",
    path: prefix + jsonPath(i.path),
    message: i.message,
  }));
}

function jsonPath(p: readonly PropertyKey[]): string {
  let out = "";
  for (const k of p) out += typeof k === "number" ? `[${k}]` : out ? `.${String(k)}` : String(k);
  return out;
}

/** Keys in the raw JSON that the schema dropped: almost always a typo ("constrains"). */
function unknownKeys(raw: unknown, parsed: unknown, path: (string | number)[] = [], out: string[] = []): string[] {
  if (Array.isArray(raw) && Array.isArray(parsed)) {
    raw.forEach((r, i) => {
      unknownKeys(r, parsed[i], [...path, i], out);
    });
  } else if (raw && parsed && typeof raw === "object" && typeof parsed === "object") {
    for (const k of Object.keys(raw)) {
      if (!(k in parsed)) out.push(jsonPath([...path, k]));
      else unknownKeys((raw as Record<string, unknown>)[k], (parsed as Record<string, unknown>)[k], [...path, k], out);
    }
  }
  return out;
}

/** 53-bit string hash (cyrb53): enough to tell two runs apart, no crypto import in the engine. */
function hash(s: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

/** Required free-text attributes are not walked: give them a value so the configuration can complete. */
function fillStrings(cm: CompiledModel, s: Selections): Selections {
  const out = { ...s };
  for (const a of cm.attrs)
    if (a.def.type === "string" && a.def.required !== false && !(a.def.id in out)) out[a.def.id] = "test";
  return out;
}

// ---------------------------------------------------------------------------------------------
// Engine run: the part that must be deterministic, executed twice

interface EngineRun {
  findings: PackFinding[];
  walk: PackWalkSummary;
  /** A complete configuration found by the walks, for the application check. */
  sample?: Selections;
  trace: string;
}

function runEngine(
  model: unknown,
  lists: PriceList[],
  file: { model: string; prices: string; parts?: string },
  productId: string,
  opts: Required<ValidatePackOptions>,
  library?: PartLibrary,
): EngineRun {
  const f = (
    check: PackCheckId,
    level: PackFinding["level"],
    code: string,
    message: string,
    extra: Partial<PackFinding> = {},
  ): PackFinding => ({ level, group: "engine", check, code, message, file: file.model, ...extra });
  const findings: PackFinding[] = [];
  const walk: PackWalkSummary = { product: productId, walks: opts.walks, deadEnds: 0, incomplete: 0, priced: 0 };
  const trace: string[] = [];
  let sample: Selections | undefined;
  const cm = compile(model);
  const v = validateModel(cm);
  for (const d of v.diagnostics) {
    if (d.code === "contradiction")
      findings.push(f("model.consistent", "error", d.code, d.message, { path: d.where, params: { where: d.where } }));
    else if (d.level === "warning")
      findings.push(f("model.reachable", "warning", d.code, d.message, { path: d.where, params: { where: d.where } }));
  }
  if (!v.ok) return { findings, walk, trace: "" };
  const firstDeadEnd: Selections[] = [];
  const firstIncomplete: Selections[] = [];
  const priceFail = new Map<string, { reason: string; example: Selections }>();
  // 3D (ADR 0018): every complete configuration must draw with the pack's part library.
  let sceneFail: { what: string; example: Selections } | undefined;
  const unknownMaterials = new Set<string>();
  for (let i = 0; i < opts.walks; i++) {
    const w = randomWalk(cm, opts.seed + i);
    if (w.deadEnd) {
      walk.deadEnds++;
      if (firstDeadEnd.length === 0) firstDeadEnd.push(w.deadEnd);
      trace.push(`d${i}:${JSON.stringify(w.deadEnd)}`);
      continue;
    }
    const sel = fillStrings(cm, w.steps[w.steps.length - 1]!.selections);
    const ev = evaluate(cm, sel);
    trace.push(`${i}:${ev.status}:${JSON.stringify(sel)}`);
    if (ev.status === "invalid" || ev.status === "incomplete") {
      walk.incomplete++;
      if (firstIncomplete.length === 0) firstIncomplete.push(sel);
      continue;
    }
    sample ??= sel;
    if (library) {
      try {
        const d = describeVisual(cm, sel);
        if (!("error" in d)) {
          const sc = buildScene(d, library);
          for (const u of sc.unknownMaterials) unknownMaterials.add(u);
          const what = sc.missing[0] ?? (sc.truncated ? "too many primitives" : undefined);
          if (what !== undefined) sceneFail ??= { what, example: sel };
          trace.push(`scene:${hash(JSON.stringify(sc))}`);
        }
      } catch (e) {
        sceneFail ??= { what: errorText(e), example: sel };
      }
    }
    let allPriced = true;
    for (const pl of lists) {
      let reason: string | undefined;
      try {
        const p = price(cm, [pl], sel, { date: pl.validFrom ?? opts.date, customerId: pl.customerId });
        if (p.ok) trace.push(`${pl.id}@${pl.version}=${p.gross}`);
        else reason = p.reason;
      } catch (e) {
        reason = errorText(e);
      }
      if (reason !== undefined) {
        allPriced = false;
        const key = `${pl.id}@${pl.version}`;
        if (!priceFail.has(key)) priceFail.set(key, { reason, example: sel });
      }
    }
    if (allPriced) walk.priced++;
  }
  const example = (s: Selections) =>
    Object.entries(s)
      .slice(0, 6)
      .map(([k, x]) => `${k} = ${Array.isArray(x) ? x.join("+") : String(x)}`)
      .join(", ");
  if (walk.deadEnds)
    findings.push(
      f(
        "walks.no_dead_end",
        "error",
        "dead_end",
        `${walk.deadEnds} of ${opts.walks} walks reach a dead end: choosing only allowed values leaves no valid configuration`,
        { params: { count: walk.deadEnds, walks: opts.walks, example: example(firstDeadEnd[0]!) } },
      ),
    );
  if (walk.incomplete)
    findings.push(
      f(
        "walks.complete",
        "error",
        "walk_incomplete",
        `${walk.incomplete} of ${opts.walks} walks end without a complete configuration`,
        { params: { count: walk.incomplete, walks: opts.walks, example: example(firstIncomplete[0]!) } },
      ),
    );
  for (const [key, { reason, example: ex }] of priceFail)
    findings.push({
      ...f(
        "walks.priced",
        "error",
        "price_failed",
        `price list ${key} cannot price a complete configuration: ${reason}`,
        {
          params: { list: key, reason, example: example(ex) },
        },
      ),
      file: file.prices,
    });
  if (sceneFail)
    findings.push({
      ...f(
        "scene.parts",
        "error",
        "scene_failed",
        `the part library cannot draw a complete configuration (${sceneFail.what})`,
        { params: { what: sceneFail.what, example: example(sceneFail.example) } },
      ),
      file: file.parts,
    });
  if (unknownMaterials.size)
    findings.push({
      ...f(
        "scene.parts",
        "warning",
        "scene_material",
        `the part library has no material for ${[...unknownMaterials].join(", ")}: drawn as a placeholder`,
        { params: { codes: [...unknownMaterials].join(", ") } },
      ),
      file: file.parts,
    });
  if (opts.walks > 0 && walk.deadEnds + walk.incomplete === opts.walks)
    findings.push(
      f("walks.complete", "error", "no_complete_configuration", "no walk reached a complete configuration"),
    );
  return { findings, walk, sample, trace: trace.join("\n") };
}

// ---------------------------------------------------------------------------------------------
// validatePack

export function validatePack(
  files: Record<string, string>,
  options: ValidatePackOptions,
): { report: PackReport; products: ValidatedProduct[] } {
  const opts: Required<ValidatePackOptions> = { walks: 500, seed: 1, ...options };
  const findings: PackFinding[] = [];
  const ran = new Set<PackCheckId>();
  const products: ValidatedProduct[] = [];
  const summaries: PackProductSummary[] = [];
  const walks: PackWalkSummary[] = [];
  const traces: string[] = [];
  let manifestOut: PackReport["pack"];

  const finish = (): { report: PackReport; products: ValidatedProduct[] } => {
    const checks: PackCheck[] = PACK_CHECKS.map(([group, id]) => {
      const mine = findings.filter((x) => x.check === id);
      const status = mine.some((x) => x.level === "error")
        ? "failed"
        : mine.length
          ? "warning"
          : ran.has(id)
            ? "passed"
            : "skipped";
      return { id, group, status };
    });
    const ok = !findings.some((x) => x.level === "error") && checks.every((c) => c.status !== "skipped");
    return {
      report: {
        ok,
        pack: manifestOut,
        products: summaries,
        checks,
        findings,
        walks,
        fingerprint: hash(traces.join("\n\n")),
      },
      products: ok ? products : [],
    };
  };

  try {
    // ---- format: files
    ran.add("files.json");
    ran.add("limits");
    const total = Object.values(files).reduce((n, s) => n + s.length, 0);
    if (total > PACK_LIMITS.totalBytes)
      findings.push({
        level: "error",
        group: "format",
        check: "limits",
        code: "too_large",
        message: `the pack is ${total} bytes, the limit is ${PACK_LIMITS.totalBytes}`,
        params: { bytes: total, limit: PACK_LIMITS.totalBytes },
      });
    const json = new Map<string, unknown>();
    for (const [name, text] of Object.entries(files).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
      if (!name.endsWith(".json")) {
        findings.push({
          level: "error",
          group: "format",
          check: "files.expected",
          code: "not_json",
          file: name,
          message: `${name} is not a JSON file: a pack holds data only`,
        });
        continue;
      }
      try {
        json.set(name, JSON.parse(text));
      } catch (e) {
        findings.push({
          level: "error",
          group: "format",
          check: "files.json",
          code: "invalid_json",
          file: name,
          message: errorText(e),
        });
      }
    }
    ran.add("files.expected");
    if (!(PACK_MANIFEST in files)) {
      findings.push({
        level: "error",
        group: "format",
        check: "files.expected",
        code: "manifest_missing",
        file: PACK_MANIFEST,
        message: `${PACK_MANIFEST} is missing from the root of the pack`,
      });
      return finish();
    }
    // ---- format: manifest
    ran.add("manifest.schema");
    const rawManifest = json.get(PACK_MANIFEST);
    if (rawManifest === undefined) return finish();
    const mp = PackManifestSchema.safeParse(rawManifest);
    if (!mp.success) {
      findings.push(...zodFindings(mp.error, { group: "format", check: "manifest.schema", file: PACK_MANIFEST }));
      return finish();
    }
    const manifest = mp.data;
    manifestOut = {
      id: manifest.id,
      name: manifest.name,
      sector: manifest.sector,
      version: manifest.version,
      ...(manifest.description ? { description: manifest.description } : {}),
    };
    const referenced = new Set([PACK_MANIFEST]);
    const seenProducts = new Set<string>();
    manifest.products.forEach((p, i) => {
      if (seenProducts.has(p.id))
        findings.push({
          level: "error",
          group: "format",
          check: "ids.match",
          code: "duplicate_product",
          file: PACK_MANIFEST,
          path: `products[${i}].id`,
          message: `product ${p.id} is listed twice`,
          params: { id: p.id },
        });
      seenProducts.add(p.id);
      for (const k of ["model", "prices", "parts"] as const) {
        const name = p[k];
        if (name === undefined) continue;
        referenced.add(name);
        if (!(name in files))
          findings.push({
            level: "error",
            group: "format",
            check: "files.expected",
            code: "file_missing",
            file: PACK_MANIFEST,
            path: `products[${i}].${k}`,
            message: `${name} is listed in ${PACK_MANIFEST} but is not in the pack`,
            params: { name },
          });
      }
    });
    for (const name of Object.keys(files))
      if (!referenced.has(name))
        findings.push({
          level: "error",
          group: "format",
          check: "files.expected",
          code: "file_unexpected",
          file: name,
          message: `${name} is not listed in ${PACK_MANIFEST}`,
          params: { name },
        });

    // ---- per product
    for (const p of manifest.products) {
      const file = { model: p.model, prices: p.prices, parts: p.parts };
      const start = findings.length;
      const failed = () => findings.slice(start).some((x) => x.level === "error");
      const rawModel = json.get(p.model);
      const rawPrices = json.get(p.prices);
      if (rawModel === undefined || rawPrices === undefined) continue;

      // format: schemas, unknown fields, ids, limits
      ran.add("model.schema");
      ran.add("prices.schema");
      ran.add("ids.match");
      // A schema version newer than the engine is left as it is, for the schema to refuse with the version's path.
      let upgraded: unknown = rawModel;
      try {
        upgraded = migrateModel(rawModel).model;
      } catch {}
      const m = ProductModelSchema.safeParse(upgraded);
      if (!m.success) findings.push(...zodFindings(m.error, { group: "format", check: "model.schema", file: p.model }));
      else
        for (const path of unknownKeys(rawModel, m.data))
          findings.push({
            level: "error",
            group: "format",
            check: "model.schema",
            code: "unknown_field",
            file: p.model,
            path,
            message: `unknown field ${path}`,
            params: { path },
          });
      const listsRaw = Array.isArray(rawPrices) ? rawPrices : undefined;
      if (!listsRaw)
        findings.push({
          level: "error",
          group: "format",
          check: "prices.schema",
          code: "prices_not_array",
          file: p.prices,
          message: `${p.prices} must hold an array of price lists`,
        });
      const lists: PriceList[] = [];
      listsRaw?.forEach((l, i) => {
        const r = PriceListSchema.safeParse(l);
        if (!r.success)
          findings.push(
            ...zodFindings(r.error, { group: "format", check: "prices.schema", file: p.prices }, `[${i}].`),
          );
        else {
          for (const path of unknownKeys(l, r.data, [i]))
            findings.push({
              level: "error",
              group: "format",
              check: "prices.schema",
              code: "unknown_field",
              file: p.prices,
              path,
              message: `unknown field ${path}`,
              params: { path },
            });
          lists.push(r.data);
        }
      });
      if (!m.success || !listsRaw || lists.length !== listsRaw.length) continue;
      const model = m.data;
      if (model.id !== p.id)
        findings.push({
          level: "error",
          group: "format",
          check: "ids.match",
          code: "model_id",
          file: p.model,
          path: "id",
          message: `the model id is ${model.id}, ${PACK_MANIFEST} says ${p.id}`,
          params: { found: model.id, expected: p.id },
        });
      lists.forEach((l, i) => {
        if (l.productId !== p.id)
          findings.push({
            level: "error",
            group: "format",
            check: "ids.match",
            code: "price_list_product",
            file: p.prices,
            path: `[${i}].productId`,
            message: `price list ${l.id} belongs to ${l.productId}, not to ${p.id}`,
            params: { list: l.id, found: l.productId, expected: p.id },
          });
      });
      const limit = (ok: boolean, what: string, n: number, max: number, path?: string) => {
        if (!ok)
          findings.push({
            level: "error",
            group: "format",
            check: "limits",
            code: "limit",
            file: path?.startsWith("[") ? p.prices : p.model,
            path,
            message: `${what}: ${n}, the limit is ${max}`,
            params: { what, count: n, limit: max },
          });
      };
      const logic = model.constraints.length + model.rules.length + model.formulas.length;
      limit(
        model.attributes.length <= PACK_LIMITS.attributes,
        "attributes",
        model.attributes.length,
        PACK_LIMITS.attributes,
      );
      limit(logic <= PACK_LIMITS.logic, "constraints, rules and formulas", logic, PACK_LIMITS.logic);
      model.attributes.forEach((a, i) => {
        if ("options" in a)
          limit(
            a.options.length <= PACK_LIMITS.optionsPerAttribute,
            `options of ${a.id}`,
            a.options.length,
            PACK_LIMITS.optionsPerAttribute,
            `attributes[${i}].options`,
          );
      });
      limit(
        lists.length <= PACK_LIMITS.priceListsPerProduct,
        "price lists",
        lists.length,
        PACK_LIMITS.priceListsPerProduct,
        "[0]",
      );
      lists.forEach((l, i) => {
        limit(
          l.rules.length <= PACK_LIMITS.priceRulesPerList,
          `rules of ${l.id}`,
          l.rules.length,
          PACK_LIMITS.priceRulesPerList,
          `[${i}].rules`,
        );
      });
      if (lists.length === 0)
        findings.push({
          level: "error",
          group: "format",
          check: "prices.schema",
          code: "no_price_list",
          file: p.prices,
          message: `${p.id} has no price list`,
        });

      summaries.push({
        id: p.id,
        label: model.label,
        attributes: model.attributes.length,
        formulas: model.formulas.length,
        constraints: model.constraints.length,
        rules: model.rules.length,
        modules: model.modules.length,
        priceLists: lists.length,
      });
      // format and coverage of the part library for the 3D view (ADR 0018); optional per product
      ran.add("parts.schema");
      ran.add("scene.parts");
      let library: PartLibrary | undefined;
      const rawParts = p.parts === undefined ? undefined : json.get(p.parts);
      if (p.parts !== undefined && rawParts !== undefined) {
        const lp = PartLibrarySchema.safeParse(rawParts);
        if (!lp.success)
          findings.push(...zodFindings(lp.error, { group: "format", check: "parts.schema", file: p.parts }));
        else {
          for (const path of unknownKeys(rawParts, lp.data))
            findings.push({
              level: "error",
              group: "format",
              check: "parts.schema",
              code: "unknown_field",
              file: p.parts,
              path,
              message: `unknown field ${path}`,
              params: { path },
            });
          if (lp.data.product !== p.id)
            findings.push({
              level: "error",
              group: "format",
              check: "parts.schema",
              code: "parts_product",
              file: p.parts,
              path: "product",
              message: `the part library is for ${lp.data.product}, not ${p.id}`,
              params: { found: lp.data.product, expected: p.id },
            });
          for (const part of partsOfModel(model))
            if (!(part in lp.data.parts))
              findings.push({
                level: "error",
                group: "engine",
                check: "scene.parts",
                code: "parts_missing",
                file: p.parts,
                path: "parts",
                message: `the model draws a ${part} but the part library has no entry for it`,
                params: { part },
              });
          library = lp.data;
        }
      }
      if (failed()) continue;

      // coherence: unique ids, references (the engine's compiler), price expressions, validity
      ran.add("model.unique_ids");
      const dup = (kind: string, ids: string[], path: string) => {
        const seen = new Set<string>();
        ids.forEach((id, i) => {
          if (seen.has(id))
            findings.push({
              level: "error",
              group: "coherence",
              check: "model.unique_ids",
              code: "duplicate_id",
              file: p.model,
              path: `${path}[${i}].id`,
              message: `${kind} ${id} is defined twice`,
              params: { kind, id },
            });
          seen.add(id);
        });
      };
      dup(
        "module",
        model.modules.map((x) => x.id),
        "modules",
      );
      dup(
        "attribute",
        model.attributes.map((x) => x.id),
        "attributes",
      );
      dup(
        "formula",
        model.formulas.map((x) => x.id),
        "formulas",
      );
      dup(
        "constraint or rule",
        [...model.constraints, ...model.rules].map((x) => x.id),
        "constraints",
      );
      model.attributes.forEach((a, i) => {
        if ("options" in a)
          dup(
            `option of ${a.id}`,
            a.options.map((o) => o.id),
            `attributes[${i}].options`,
          );
      });
      lists.forEach((l, i) => {
        dup(
          `rule of price list ${l.id}`,
          l.rules.map((r) => r.id),
          `[${i}].rules`,
        );
      });
      const listKeys = lists.map((l) => `${l.id}@${l.version}`);
      dup("price list version", listKeys, "");

      ran.add("model.references");
      let cm: CompiledModel;
      try {
        cm = compile(model);
      } catch (e) {
        findings.push({
          level: "error",
          group: "coherence",
          check: "model.references",
          code: "compile",
          file: p.model,
          message: errorText(e),
        });
        continue;
      }
      for (const d of cm.diagnostics)
        if (d.level === "error")
          findings.push({
            level: "error",
            group: "coherence",
            check: "model.references",
            code: d.code,
            file: p.model,
            path: d.where,
            message: d.message,
            params: { where: d.where },
          });

      ran.add("prices.references");
      ran.add("prices.validity");
      ran.add("prices.quantity");
      lists.forEach((l, i) => {
        const at = (path: string) => `[${i}].${path}`;
        l.rules.forEach((r, j) => {
          const exprs: [string, unknown][] = [["when", r.when]];
          if (r.type === "perUnit") exprs.push(["quantity", r.quantity]);
          for (const [k, e] of exprs) {
            if (e === undefined) continue;
            try {
              cm.compileExpr(e as never, `${l.id}.${r.id}`);
            } catch (err) {
              findings.push({
                level: "error",
                group: "coherence",
                check: "prices.references",
                code: "price_expression",
                file: p.prices,
                path: at(`rules[${j}].${k}`),
                message: `price rule ${r.id} of ${l.id}: ${errorText(err)}`,
                params: { list: l.id, rule: r.id, reason: errorText(err) },
              });
            }
          }
          if (r.type === "perUnit" && BigInt(r.divisor) === 0n)
            findings.push({
              level: "error",
              group: "coherence",
              check: "prices.references",
              code: "divisor_zero",
              file: p.prices,
              path: at(`rules[${j}].divisor`),
              message: `price rule ${r.id} of ${l.id} divides by zero`,
              params: { list: l.id, rule: r.id },
            });
        });
        if (!/^[A-Z]{3}$/.test(l.currency))
          findings.push({
            level: "error",
            group: "coherence",
            check: "prices.validity",
            code: "currency",
            file: p.prices,
            path: at("currency"),
            message: `currency ${l.currency} is not an ISO 4217 code`,
            params: { currency: l.currency },
          });
        for (const k of ["validFrom", "validTo"] as const) {
          const d = l[k];
          if (d !== undefined && (!isoDate.test(d) || Number.isNaN(Date.parse(`${d}T00:00:00Z`))))
            findings.push({
              level: "error",
              group: "coherence",
              check: "prices.validity",
              code: "date",
              file: p.prices,
              path: at(k),
              message: `${k} ${d} is not a date (YYYY-MM-DD)`,
              params: { field: k, value: d },
            });
        }
        if (l.validFrom && l.validTo && l.validFrom > l.validTo)
          findings.push({
            level: "error",
            group: "coherence",
            check: "prices.validity",
            code: "date_range",
            file: p.prices,
            path: at("validTo"),
            message: `price list ${l.id} ends (${l.validTo}) before it starts (${l.validFrom})`,
            params: { list: l.id, from: l.validFrom, to: l.validTo },
          });
        if (l.quantityAttr !== undefined) {
          const a = model.attributes.find((x) => x.id === l.quantityAttr);
          if (!a || !["integer", "quantity"].includes(a.type))
            findings.push({
              level: "error",
              group: "coherence",
              check: "prices.quantity",
              code: "quantity_attr",
              file: p.prices,
              path: at("quantityAttr"),
              message: `quantityAttr ${l.quantityAttr} is not an integer attribute of ${p.id}`,
              params: { attr: l.quantityAttr },
            });
        }
      });
      const today = lists.filter(
        (l) =>
          l.customerId === undefined &&
          (l.validFrom === undefined || l.validFrom <= opts.date) &&
          (l.validTo === undefined || opts.date <= l.validTo),
      );
      if (today.length === 0)
        findings.push({
          level: "warning",
          group: "coherence",
          check: "prices.validity",
          code: "no_list_today",
          file: p.prices,
          message: `no public price list of ${p.id} is valid on ${opts.date}`,
          params: { date: opts.date },
        });
      if (failed()) continue;

      // engine: static analysis, walks, prices; twice, and the two runs must agree
      for (const c of [
        "model.consistent",
        "model.reachable",
        "walks.no_dead_end",
        "walks.complete",
        "walks.priced",
        "determinism",
      ] as const)
        ran.add(c);
      let first: EngineRun;
      let second: EngineRun;
      try {
        first = runEngine(model, lists, file, p.id, opts, library);
        second = runEngine(JSON.parse(JSON.stringify(rawModel)), lists, file, p.id, opts, library);
      } catch (e) {
        findings.push({
          level: "error",
          group: "engine",
          check: "model.consistent",
          code: "engine_crash",
          file: p.model,
          message: `the engine stopped on this model: ${errorText(e)}`,
          params: { reason: errorText(e) },
        });
        continue;
      }
      findings.push(...first.findings);
      walks.push(first.walk);
      traces.push(`${p.id}\n${first.trace}`);
      if (
        hash(first.trace) !== hash(second.trace) ||
        JSON.stringify(first.findings) !== JSON.stringify(second.findings)
      )
        findings.push({
          level: "error",
          group: "engine",
          check: "determinism",
          code: "nondeterministic",
          file: p.model,
          message: `two runs of the engine on ${p.id} gave different results`,
        });
      if (first.findings.some((x) => x.level === "error")) continue;

      // application: the path a tenant takes (services createFromPack), in memory
      ran.add("draft.document");
      let doc: DraftDocument;
      try {
        doc = packDraft(rawModel, listsRaw);
      } catch (e) {
        findings.push({
          level: "error",
          group: "application",
          check: "draft.document",
          code: "draft_document",
          file: p.model,
          message: errorText(e),
        });
        continue;
      }
      ran.add("draft.replay");
      const rebuilt = replay(emptyDraft(doc.model.id, doc.model.label), commandsFor(doc));
      if (!rebuilt.ok) {
        findings.push({
          level: "error",
          group: "application",
          check: "draft.replay",
          code: rebuilt.code,
          file: p.model,
          message: `step ${rebuilt.index + 1} of the draft is refused: ${rebuilt.message}`,
          params: { step: rebuilt.index + 1, reason: rebuilt.message },
        });
        continue;
      }
      ran.add("draft.check");
      const verdict = checkDraft(rebuilt.document);
      for (const d of verdict.diagnostics)
        if (d.level === "error")
          findings.push({
            level: "error",
            group: "application",
            check: "draft.check",
            code: d.code,
            file: p.model,
            path: d.where,
            message: d.message,
          });
      if (!verdict.publishable) continue;
      ran.add("draft.quote");
      const cmDraft = compile(rebuilt.document.model);
      const sample = first.sample ?? {};
      const quoted = today[0] ?? lists[0]!;
      try {
        const q = price(cmDraft, rebuilt.document.priceLists, sample, {
          date: quoted.validFrom && quoted.validFrom > opts.date ? quoted.validFrom : opts.date,
          customerId: quoted.customerId,
        });
        if (!q.ok)
          findings.push({
            level: "error",
            group: "application",
            check: "draft.quote",
            code: "quote",
            file: p.prices,
            message: `the draft cannot quote a complete configuration: ${q.reason}`,
            params: { reason: q.reason },
          });
      } catch (e) {
        findings.push({
          level: "error",
          group: "application",
          check: "draft.quote",
          code: "quote",
          file: p.prices,
          message: `the draft cannot quote a complete configuration: ${errorText(e)}`,
          params: { reason: errorText(e) },
        });
        continue;
      }
      products.push({ id: p.id, document: doc });
    }
  } catch (e) {
    // Never throw: an unexpected failure is itself a finding that blocks publication.
    findings.push({
      level: "error",
      group: "format",
      check: "files.json",
      code: "validator_crash",
      message: `validation stopped: ${errorText(e)}`,
      params: { reason: errorText(e) },
    });
  }
  return finish();
}
