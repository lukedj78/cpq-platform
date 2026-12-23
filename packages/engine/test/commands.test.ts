import { describe, expect, it } from "vitest";
import { industryPacks } from "../sectors/packs.ts";
import { pergolaModel, pergolaPriceList } from "../sectors/pergola.ts";
import { E } from "../src/ast.ts";
import { applyCommand, checkDraft, commandsFor, type DraftDocument, emptyDraft, replay } from "../src/commands.ts";
import { roundTrip } from "./helpers.ts";

const ok = (doc: DraftDocument, cmd: unknown): DraftDocument => {
  const r = applyCommand(doc, cmd);
  if (!r.ok) throw new Error(r.message);
  return r.document;
};

const door = () => {
  let d = emptyDraft("porta", "Porta");
  d = ok(d, { type: "attribute.add", attribute: { id: "larghezza", type: "integer", min: 600, max: 8000 } });
  d = ok(d, {
    type: "attribute.add",
    attribute: { id: "materiale", type: "enum", options: [{ id: "acciaio" }, { id: "alluminio" }] },
  });
  return d;
};

describe("model commands (ADR 0004)", () => {
  it("an empty draft is not publishable, a draft with attributes is", () => {
    expect(checkDraft(emptyDraft("porta", "Porta")).publishable).toBe(false);
    expect(checkDraft(door()).publishable).toBe(true);
  });

  it("refuses an expression nested past any formula instead of running out of stack", () => {
    let expr: unknown = { k: "lit", v: true };
    for (let i = 0; i < 20_000; i++) expr = { k: "not", a: expr };
    const d = { model: { schemaVersion: 1, id: "m", version: 0, label: "M" }, priceLists: [] } as never;
    expect(applyCommand(d, { type: "formula.add", formula: { id: "f", label: "F", expr } })).toMatchObject({
      ok: false,
      code: "invalid_command",
    });
  });

  it("refuses duplicates and unknown ids with a typed code, never throws", () => {
    const d = door();
    const dup = applyCommand(d, { type: "attribute.add", attribute: { id: "larghezza", type: "boolean" } });
    expect(dup).toMatchObject({ ok: false, code: "duplicate_id" });
    expect(applyCommand(d, { type: "rule.remove", id: "nope" })).toMatchObject({ ok: false, code: "not_found" });
    expect(applyCommand(d, { type: "teleport" })).toMatchObject({ ok: false, code: "invalid_command" });
    expect(applyCommand(d, { type: "option.add", attribute: "larghezza", option: { id: "x" } })).toMatchObject({
      ok: false,
      code: "invalid_command",
    });
  });

  it("formulas share the attribute namespace", () => {
    const r = applyCommand(door(), { type: "formula.add", formula: { id: "materiale", expr: E.lit(1) } });
    expect(r).toMatchObject({ ok: false, code: "duplicate_id" });
  });

  it("does not mutate the input document", () => {
    const d = door();
    const before = JSON.stringify(d);
    ok(d, { type: "option.add", attribute: "materiale", option: { id: "inox" } });
    expect(JSON.stringify(d)).toBe(before);
  });

  it("the engine reports dangling references after a removal", () => {
    let d = door();
    d = ok(d, {
      type: "constraint.add",
      constraint: {
        id: "c1",
        severity: "hard",
        expr: E.cmp("<=", E.ref("larghezza"), E.lit(5000)),
        message: "max 5 m",
      },
    });
    expect(checkDraft(d).publishable).toBe(true);
    d = ok(d, { type: "attribute.remove", id: "larghezza" });
    const v = checkDraft(d);
    expect(v.publishable).toBe(false);
    expect(v.diagnostics.some((x) => x.level === "error")).toBe(true);
  });

  it("rebuilding a sector model command by command gives the same document; replay is undo", () => {
    const src = roundTrip(pergolaModel) as DraftDocument["model"];
    const cmds: unknown[] = [
      ...(src.modules ?? []).map((module) => ({ type: "module.add", module })),
      ...src.attributes.map((attribute) => ({ type: "attribute.add", attribute })),
      ...(src.formulas ?? []).map((formula) => ({ type: "formula.add", formula })),
      ...(src.constraints ?? []).map((constraint) => ({ type: "constraint.add", constraint })),
      ...(src.rules ?? []).map((rule) => ({ type: "rule.add", rule })),
      { type: "priceList.add", priceList: roundTrip(pergolaPriceList) },
    ];
    const base = emptyDraft(src.id, src.label);
    const r = replay(base, cmds);
    if (!r.ok) throw new Error(r.message);
    expect(checkDraft(r.document).publishable).toBe(true);
    const undone = replay(base, cmds.slice(0, -1));
    expect(undone.ok && undone.document.priceLists).toEqual([]);
  });

  it("flags a price list of another product", () => {
    const d = ok(door(), { type: "priceList.add", priceList: roundTrip(pergolaPriceList) });
    expect(checkDraft(d).diagnostics.map((x) => x.code)).toContain("price_list_product");
  });
});

describe("test cases (Test Studio)", () => {
  it("passes and fails with the field that differs", async () => {
    const { runTestCase } = await import("../src/testing.ts");
    const d = door();
    expect(
      runTestCase(
        d,
        { name: "ok", selections: { larghezza: 1000 }, expectation: { status: "incomplete" } },
        "2027-01-01",
      ).passed,
    ).toBe(true);
    const r = runTestCase(
      d,
      { name: "ko", selections: { larghezza: 1000 }, expectation: { status: "valid" } },
      "2027-01-01",
    );
    expect(r.passed).toBe(false);
    expect(r.failures[0]).toMatchObject({ field: "status", expected: "valid", actual: "incomplete" });
  });
});

describe("commandsFor", () => {
  it.each(industryPacks.map((p) => [p.id, p] as const))("rebuilds %s from an empty draft", (_id, p) => {
    const r = replay(emptyDraft(p.document.model.id, "x"), commandsFor(p.document));
    if (!r.ok) throw new Error(r.message);
    expect(r.document).toEqual(p.document);
    if (r.ok) expect(checkDraft(r.document).publishable).toBe(true);
  });
});

describe("visual.set", () => {
  it("sets the drawing, which the engine then describes, and takes it away with null", async () => {
    const { compile } = await import("../src/engine.ts");
    const { describeVisual } = await import("../src/visual.ts");
    let d = door();
    d = ok(d, {
      type: "visual.set",
      visual: {
        kind: "plan",
        units: "mm",
        nodes: [
          { id: "telaio", part: "frame", params: { width: E.ref("larghezza") } },
          {
            id: "lamelle",
            part: "member",
            repeat: { k: "fn", f: "floor", xs: [{ k: "arith", op: "/", a: E.ref("larghezza"), b: E.lit(1000) }] },
            params: { label: E.lit("lamelle") },
          },
        ],
      },
    });
    const v = describeVisual(compile(d.model), { larghezza: 3500, materiale: "acciaio" });
    expect("error" in v ? v.error : v.parts.map((p) => p.part)).toEqual(["frame", "member", "member", "member"]);
    expect(commandsFor(d).at(-1)).toMatchObject({ type: "visual.set" });
    expect(ok(d, { type: "visual.set", visual: null }).model.visual).toBeUndefined();
  });
});
