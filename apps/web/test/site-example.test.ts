import { availableValues, compile, price } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import windowModel from "../../../packages/engine/sectors/json/serramenti/finestra.model.json";
import windowPrices from "../../../packages/engine/sectors/json/serramenti/finestra.prices.json";
import model from "../../../packages/engine/sectors/json/tende-pergole/pb_300.model.json";
import prices from "../../../packages/engine/sectors/json/tende-pergole/pb_300.prices.json";
import { awningExample as example, windowExample } from "../lib/site/example";

const compiled = compile(model as unknown as Parameters<typeof compile>[0]);
const lists = prices as unknown as Parameters<typeof price>[1];
const today = { date: "2026-12-24" };

describe("the example on the public pages", () => {
  it("shows the lines and the total the engine gives", () => {
    const result = price(compiled, lists, example.selections, today);
    if (!result.ok) throw new Error(result.reason);
    expect(result.lines.map((line) => Number(line.amount))).toEqual(example.lines.map((line) => line.amount));
    expect(Number(result.net)).toBe(example.net);
  });

  it("answers the API request it prints with that price", () => {
    const result = price(compiled, lists, { larghezza: 4000 }, today);
    expect(result.ok && String(result.net)).toBe(/"net": "(\d+)"/.exec(example.request)?.[1]);
  });

  it("stops the recessed pergola where it says", () => {
    const recessed = (larghezza: number) =>
      availableValues(compiled, { larghezza })
        .attributes.find((a) => a.id === "installazione")
        ?.options?.find((o) => o.id === "incasso")?.allowed;
    expect(recessed(example.recessMax)).toBe(true);
    expect(recessed(example.recessMax + 1)).toBe(false);
  });

  it("shows the window as the engine prices it, and stops its two sashes where the widget's page says", () => {
    const window = compile(windowModel as unknown as Parameters<typeof compile>[0]);
    const windowLists = windowPrices as unknown as Parameters<typeof price>[1];
    const result = price(window, windowLists, { tipologia: "due_ante", ...windowExample.selections }, today);
    if (!result.ok) throw new Error(result.reason);
    expect(result.lines.map((line) => Number(line.amount))).toEqual(windowExample.lines.map((line) => line.amount));
    expect(Number(result.net)).toBe(windowExample.net);
    const fits = (larghezza: number) => price(window, windowLists, { tipologia: "due_ante", larghezza }, today).ok;
    expect(fits(windowExample.twoSashesMax)).toBe(true);
    expect(fits(windowExample.twoSashesMax + 1)).toBe(false);
  });
});
