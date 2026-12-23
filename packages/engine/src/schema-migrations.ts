/**
 * Migrations between versions of the model's schema (F1.1.4). A stored model keeps the `schemaVersion` it was written
 * with; before the engine reads it, each step from that version to the current one rewrites the JSON, in order. The
 * steps are pure data-to-data functions: the same document always becomes the same model (the engine stays
 * deterministic), and nothing stored is changed — the upgrade happens on the way in.
 *
 * Version 1 is the only one so far, so the list is empty. A change that breaks the schema adds its step here
 * (`{ from: 1, to: 2, up }`), raises CURRENT_MODEL_SCHEMA_VERSION and the literal in ProductModelSchema, and adds a test
 * with a version-1 document that must still configure and price the same.
 */

export const CURRENT_MODEL_SCHEMA_VERSION = 1;

export interface SchemaMigration {
  from: number;
  to: number;
  /** Rewrites a document of version `from` into one of version `to`; it never reads anything else. */
  up: (doc: Record<string, unknown>) => Record<string, unknown>;
}

export const MODEL_SCHEMA_MIGRATIONS: readonly SchemaMigration[] = [];

export class SchemaVersionError extends Error {
  constructor(
    message: string,
    readonly found: unknown,
  ) {
    super(message);
    this.name = "SchemaVersionError";
  }
}

/**
 * The document brought to the current schema version, with the versions it went through. A document without an
 * object shape is returned as it is, for the schema to refuse with its own message. A version newer than the engine,
 * or one no step leads from, is an error: the engine never guesses what a document it does not know means.
 */
export function migrateModel(
  json: unknown,
  migrations: readonly SchemaMigration[] = MODEL_SCHEMA_MIGRATIONS,
  current: number = CURRENT_MODEL_SCHEMA_VERSION,
): { model: unknown; from: number | null; applied: number[] } {
  if (!json || typeof json !== "object" || Array.isArray(json)) return { model: json, from: null, applied: [] };
  let doc = json as Record<string, unknown>;
  const found = doc.schemaVersion;
  if (typeof found !== "number" || !Number.isInteger(found) || found < 1)
    return { model: json, from: null, applied: [] };
  if (found > current)
    throw new SchemaVersionError(
      `the model has schema version ${found}, newer than this engine's ${current}: update the engine to read it`,
      found,
    );
  const applied: number[] = [];
  let version = found;
  while (version < current) {
    const step = migrations.find((m) => m.from === version);
    if (!step || step.to <= version)
      throw new SchemaVersionError(`no migration from schema version ${version} to ${current}`, found);
    doc = { ...step.up(structuredClone(doc)), schemaVersion: step.to };
    version = step.to;
    applied.push(version);
  }
  return { model: doc, from: found, applied };
}
