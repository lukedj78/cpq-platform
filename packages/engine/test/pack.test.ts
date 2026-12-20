/**
 * validatePack (ADR 0017): the repository packs pass every check, and each check stops the
 * broken pack it exists for. Every broken pack below is the real serramenti pack with one fault.
 */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PACK_CHECKS, type PackCheckId, type PackReport, validatePack } from "../src/pack.ts";

const json = new URL("../sectors/json/", import.meta.url).pathname;
const read = (dir: string) =>
  Object.fromEntries(readdirSync(json + dir).map((f) => [f, readFileSync(`${json}${dir}/${f}`, "utf8")]));
const date = "2026-12-20";

type Files = Record<string, string>;
// biome-ignore lint/suspicious/noExplicitAny: test fixtures edit raw JSON freely
type Json = any;
const base = read("serramenti");
/** The serramenti pack with one change to one file. */
function broken(file: string, change: (j: Json) => unknown): Files {
  const j = JSON.parse(base[file]!);
  const out = change(j);
  return { ...base, [file]: JSON.stringify(out === undefined ? j : out) };
}
const MODEL = "finestra.model.json";
const PRICES = "finestra.prices.json";
const run = (files: Files, walks = 40) => validatePack(files, { date, walks }).report;
const failed = (r: PackReport) => r.checks.filter((c) => c.status === "failed").map((c) => c.id);
const codes = (r: PackReport, check: PackCheckId) => r.findings.filter((f) => f.check === check).map((f) => f.code);

describe("repository packs", () => {
  it.each(["serramenti", "tende-pergole"])("%s passes every check with 500 walks per product", (dir) => {
    const { report, products } = validatePack(read(dir), { date });
    expect(report.findings).toEqual([]);
    expect(report.checks.every((c) => c.status === "passed")).toBe(true);
    expect(report.ok).toBe(true);
    expect(report.walks.every((w) => w.walks === 500 && w.deadEnds === 0 && w.priced === 500)).toBe(true);
    expect(products.map((p) => p.document.model.id)).toEqual(report.products.map((p) => p.id));
  });

  it("is deterministic: same files, same report", () => {
    const a = validatePack(read("tende-pergole"), { date, walks: 60 }).report;
    const b = validatePack(read("tende-pergole"), { date, walks: 60 }).report;
    expect(a.fingerprint).toBe(b.fingerprint);
    expect(a).toEqual(b);
  });

  it("lists every check in a fixed order", () => {
    expect(run(base).checks.map((c) => c.id)).toEqual(PACK_CHECKS.map(([, id]) => id));
  });
});

describe("format", () => {
  it("invalid JSON", () => {
    const r = run({ ...base, [MODEL]: "{ not json" });
    expect(r.ok).toBe(false);
    expect(codes(r, "files.json")).toEqual(["invalid_json"]);
  });
  it("a file that is not JSON, and a JSON file nobody lists", () => {
    const r = run({ ...base, "script.js": "alert(1)", "extra.json": "{}" });
    expect(codes(r, "files.expected").sort()).toEqual(["file_unexpected", "file_unexpected", "not_json"]);
  });
  it("no pack.json", () => {
    const { "pack.json": _, ...rest } = base;
    expect(codes(run(rest), "files.expected")).toEqual(["manifest_missing"]);
  });
  it("pack.json with an unknown field or a missing file", () => {
    expect(failed(run(broken("pack.json", (j) => ({ ...j, autore: "x" }))))).toContain("manifest.schema");
    const r = run(
      broken("pack.json", (j) => {
        j.products[0].prices = "altro.prices.json";
      }),
    );
    expect(codes(r, "files.expected")).toContain("file_missing");
  });
  it("a typo in a model field is an error, not silently dropped", () => {
    const r = run(
      broken(MODEL, (j) => {
        j.constrains = j.constraints;
      }),
    );
    expect(r.findings).toContainEqual(
      expect.objectContaining({ check: "model.schema", code: "unknown_field", path: "constrains" }),
    );
  });
  it("a model that breaks the schema", () => {
    const r = run(
      broken(MODEL, (j) => {
        j.attributes[0].type = "colore";
      }),
    );
    expect(failed(r)).toEqual(["model.schema"]);
    expect(r.findings[0]).toMatchObject({ file: MODEL, path: "attributes[0].type" });
  });
  it("price lists that are not a list", () => {
    expect(codes(run(broken(PRICES, (j) => j[0])), "prices.schema")).toEqual(["prices_not_array"]);
  });
  it("ids that do not match pack.json", () => {
    expect(
      codes(
        run(
          broken(MODEL, (j) => {
            j.id = "porta";
          }),
        ),
        "ids.match",
      ),
    ).toEqual(["model_id"]);
    expect(
      codes(
        run(
          broken(PRICES, (j) => {
            j[0].productId = "porta";
          }),
        ),
        "ids.match",
      ),
    ).toEqual(["price_list_product"]);
  });
  it("limits", () => {
    const r = run(
      broken(MODEL, (j) => {
        for (let i = 0; i < 300; i++) j.attributes.push({ id: `extra_${i}`, type: "boolean" });
      }),
    );
    expect(codes(r, "limits")).toEqual(["limit"]);
  });
});

describe("data coherence", () => {
  it("an id defined twice", () => {
    const r = run(
      broken(MODEL, (j) => {
        j.attributes.push({ ...j.attributes[1] });
      }),
    );
    expect(r.findings).toContainEqual(
      expect.objectContaining({ check: "model.unique_ids", params: { kind: "attribute", id: "materiale" } }),
    );
  });
  it("a rule that uses an option that does not exist", () => {
    const r = run(
      broken(MODEL, (j: Json) => {
        j.rules[0].when = { k: "in", a: { k: "ref", id: "materiale" }, vs: ["titanio"] };
      }),
    );
    expect(failed(r)).toEqual(["model.references"]);
  });
  it("a constraint on an attribute that does not exist", () => {
    const r = run(
      broken(MODEL, (j: Json) => {
        j.constraints[0].expr = { k: "ref", id: "spessore" };
      }),
    );
    expect(failed(r)).toEqual(["model.references"]);
  });
  it("a price tied to an attribute the model does not have", () => {
    const r = run(
      broken(PRICES, (j: Json) => {
        j[0].rules[0].when = {
          k: "cmp",
          op: "==",
          a: { k: "ref", id: "tipologia_x" },
          b: { k: "lit", v: "a" },
        };
      }),
    );
    expect(r.findings).toContainEqual(
      expect.objectContaining({ check: "prices.references", file: PRICES, path: "[0].rules[0].when" }),
    );
  });
  it("a per-unit price that divides by zero", () => {
    const r = run(
      broken(PRICES, (j: Json) => {
        const k = j[0].rules.findIndex((x: Json) => x.type === "perUnit");
        j[0].rules[k].divisor = 0;
      }),
    );
    expect(codes(r, "prices.references")).toContain("divisor_zero");
  });
  it("a price list that ends before it starts, and one in no currency", () => {
    const r = run(
      broken(PRICES, (j: Json) => {
        Object.assign(j[0], { validTo: "2025-01-01", currency: "eur" });
      }),
    );
    expect(codes(r, "prices.validity")).toEqual(expect.arrayContaining(["currency", "date_range"]));
  });
  it("a quantity attribute that does not exist", () => {
    expect(
      codes(
        run(
          broken(PRICES, (j: Json) => {
            j[0].quantityAttr = "pezzi";
          }),
        ),
        "prices.quantity",
      ),
    ).toEqual(["quantity_attr"]);
  });
  it("no public price list valid today is a warning, not an error", () => {
    const r = run(broken(PRICES, (j: Json) => j.filter((l: Json) => l.customerId || l.validFrom === "2027-01-01")));
    expect(r.ok).toBe(true);
    expect(codes(r, "prices.validity")).toEqual(["no_list_today"]);
  });
});

describe("engine", () => {
  it("a model with no valid configuration at all", () => {
    const r = run(
      broken(MODEL, (j: Json) => {
        j.constraints.push({
          id: "c_impossibile",
          severity: "hard",
          message: "mai",
          expr: { k: "lit", v: false },
        });
      }),
    );
    expect(codes(r, "model.consistent")).toEqual(["contradiction"]);
  });
  it("a dead end the static analysis cannot see: the walks find it, with an example", () => {
    // Four attributes, three values, all different: no solution, but each value alone looks fine.
    // (Pigeonhole: propagation and one-step lookahead cannot see it; only a deeper search does.)
    const r = run(
      broken(MODEL, (j: Json) => {
        const ids = ["k1", "k2", "k3", "k4"];
        for (const id of ids) j.attributes.push({ id, type: "integer", min: 1, max: 3 });
        for (let x = 0; x < 4; x++)
          for (let y = x + 1; y < 4; y++)
            j.constraints.push({
              id: `c_${ids[x]}_${ids[y]}`,
              severity: "hard",
              message: "diversi",
              expr: { k: "cmp", op: "!=", a: { k: "ref", id: ids[x] }, b: { k: "ref", id: ids[y] } },
            });
      }),
    );
    expect(r.ok).toBe(false);
    const dead = r.findings.find((f) => f.code === "dead_end")!;
    expect(dead.params?.count).toBeGreaterThan(0);
    expect(String(dead.params?.example)).toMatch(/=/);
  });
  it("a price list that cannot price a complete configuration", () => {
    const r = run(
      broken(PRICES, (j: Json) => {
        for (const l of j)
          l.rules.push({
            type: "perUnit",
            id: "terzi",
            label: "Terzi",
            quantity: { k: "arith", op: "/", a: { k: "ref", id: "larghezza" }, b: { k: "lit", v: 7 } },
            divisor: 1,
            amount: 1,
          });
      }),
    );
    expect(codes(r, "walks.priced")).toContain("price_failed");
    expect(r.ok).toBe(false);
  });
  it("a rule that can never fire is a warning", () => {
    const r = run(
      broken(MODEL, (j: Json) => {
        j.rules.push({
          id: "r_mai",
          when: { k: "cmp", op: ">", a: { k: "ref", id: "larghezza" }, b: { k: "lit", v: 99999 } },
          actions: [{ do: "require", attr: "vetro", values: ["triplo"] }],
        });
      }),
    );
    expect(r.ok).toBe(true);
    expect(codes(r, "model.reachable")).toContain("unreachable_rule");
  });
});

describe("never throws", () => {
  it.each<[string, Files]>([
    ["empty pack", {}],
    ["null model", { ...base, [MODEL]: "null" }],
    ["numbers everywhere", { "pack.json": "42", [MODEL]: "[]", [PRICES]: "true" }],
    [
      "deep garbage",
      broken(MODEL, (j: Json) => {
        j.rules = [{ id: "x", when: { k: "and", xs: [] }, actions: [] }];
      }),
    ],
  ])("%s", (_name, files) => {
    const r = run(files);
    expect(r.ok).toBe(false);
    expect(r.findings.length).toBeGreaterThan(0);
  });
});
