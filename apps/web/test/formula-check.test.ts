import { compile, type DraftDocument, E, evaluate } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { checkFormula, modelBeside } from "../lib/model/formula-check";

const model = {
  schemaVersion: 1,
  id: "p",
  version: 1,
  label: "P",
  modules: [],
  attributes: [
    { id: "width", label: "Larghezza", type: "quantity", unit: "mm", min: 0, max: 5000, required: true },
    { id: "motor", type: "boolean", required: true },
    { id: "colour", type: "enum", options: [{ id: "red" }, { id: "blue" }], required: true },
    { id: "extras", type: "multiEnum", options: [{ id: "led" }, { id: "heater" }], required: false },
  ],
  formulas: [
    { id: "area", expr: E.mul("width", 2) },
    { id: "cost", expr: E.mul("area", 3) },
  ],
  constraints: [],
  rules: [],
  tables: [
    { id: "weights", keys: [{ id: "upto", label: "Fino a", match: "upTo" }], columns: [{ id: "kg" }], rows: [] },
  ],
} as unknown as DraftDocument["model"];
const check = (text: string, id = "area") => checkFormula(model, modelBeside(model, id), id, text);

describe("a formula while it is typed", () => {
  it("gives the expression when the engine accepts it", () => {
    expect(check("width * 3").expr).toEqual(E.mul("width", 3));
    expect(check("lookup(weights, kg, width)").expr).toEqual(E.lookup("weights", "kg", "width"));
  });

  it("takes an option's code without its quotes", () => {
    const { expr } = check("if(colour = red, 1, 2)");
    expect(expr).toEqual(E.if(E.eq("colour", "red"), 1, 2));
    expect(check("if(blue != colour, 1, 2)").expr).toBeDefined();
    const cm = compile({ ...model, formulas: [{ id: "area", expr: expr as never }] });
    expect(evaluate(cm, { colour: "red" }).formulas.area).toBe(1);
  });

  it.each([
    ["widht * 2", "unknown_name", "widht", ["width"]],
    ["1 + Larghezza", "unknown_name", "Larghezza", ["width"]],
    ["1 + nothing_like_it", "unknown_name", "nothing_like_it", []],
    ["1 + area", "itself", "area", undefined],
    ["width + motor", "needs_number", "motor", undefined],
    ["2 * (width + colour)", "needs_number", "colour", undefined],
    ["if(width, 1, 2)", "needs_yes_no", "width", undefined],
    ["if(motor and width, 1, 2)", "needs_yes_no", "width", undefined],
    ["if(motor, 1, motor)", "branches", "if(motor, 1, motor)", undefined],
    ['if(colour = "green", 1, 2)', "unknown_option", "green", ["red", "blue"]],
    ["if(colour in (red, green), 1, 2)", "unknown_option", "green", ["red", "blue"]],
    ["sum(extras, sauna: 2)", "unknown_option", "sauna", ["led", "heater"]],
    ["count(width)", "needs_choice", "width", undefined],
    ["if(motor = 3, 1, 2)", "compare", "motor = 3", undefined],
    ["ceilTo(width, width)", "step", "width", undefined],
    ["lookup(prices, kg, width)", "unknown_table", "prices", ["weights"]],
    ["lookup(weights, lb, width)", "unknown_column", "lb", ["kg"]],
    ["lookup(weights, kg, width, 2)", "key_count", "lookup(weights, kg, width, 2)", ["Fino a"]],
    ["width > 3", "not_a_number", "width > 3", undefined],
    ["width *", "unfinished", "", undefined],
  ])("%s: %s", (text, code, found, instead) => {
    expect(check(text).problem).toMatchObject({ code, found });
    expect(check(text).problem?.instead).toEqual(instead);
  });

  it("says where the wrong part stands", () => {
    expect(check("2 * (width + colour)").problem).toMatchObject({ from: 13, to: 19 });
  });
});
