// F1.1.4: a model stored with an older schema version is brought to the current one before the engine reads it.
import { describe, expect, it } from "vitest";
import {
  CURRENT_MODEL_SCHEMA_VERSION,
  checkDraft,
  compile,
  MODEL_SCHEMA_MIGRATIONS,
  migrateModel,
  type SchemaMigration,
  SchemaVersionError,
} from "../src/index.ts";

const v1 = {
  schemaVersion: 1,
  id: "porta",
  version: 1,
  label: "Porta",
  attributes: [{ id: "larghezza", label: "Larghezza", type: "integer", min: 600, max: 1200 }],
};

// Two made-up steps, as a future schema would add them: 1 → 2 renames `label` to `name`, 2 → 3 adds a default.
const steps: SchemaMigration[] = [
  { from: 2, to: 3, up: (d) => ({ ...d, notes: d.notes ?? [] }) },
  {
    from: 1,
    to: 2,
    up: ({ label, ...rest }) => ({ ...rest, name: label }),
  },
];

describe("model schema migrations", () => {
  it("leaves a current document as it is", () => {
    expect(CURRENT_MODEL_SCHEMA_VERSION).toBe(1);
    expect(MODEL_SCHEMA_MIGRATIONS).toEqual([]);
    expect(migrateModel(v1)).toEqual({ model: v1, from: 1, applied: [] });
    expect(compile(v1).model.id).toBe("porta");
  });

  it("applies every step in order, the same way each time, without touching the stored document", () => {
    const stored = structuredClone(v1);
    const once = migrateModel(stored, steps, 3);
    expect(once).toEqual({
      model: { ...v1, label: undefined, name: "Porta", notes: [], schemaVersion: 3 },
      from: 1,
      applied: [2, 3],
    });
    expect(migrateModel(stored, steps, 3)).toEqual(once);
    expect(stored).toEqual(v1);
  });

  it("refuses a version newer than the engine, or one no step leads from", () => {
    expect(() => migrateModel({ ...v1, schemaVersion: 2 })).toThrow(SchemaVersionError);
    expect(() => migrateModel(v1, [steps[0] as SchemaMigration], 3)).toThrow(/no migration from schema version 1/);
    const verdict = checkDraft({ model: { ...v1, schemaVersion: 2 }, priceLists: [] } as never);
    expect(verdict.publishable).toBe(false);
    expect(verdict.diagnostics[0]).toMatchObject({ code: "schema", where: "schemaVersion" });
  });

  it("hands anything that is not a versioned document to the schema, which refuses it", () => {
    expect(migrateModel(null).from).toBeNull();
    expect(migrateModel({ id: "x" }).from).toBeNull();
    expect(() => compile({ id: "x" })).toThrow();
  });
});
