import type { DraftDocument } from "@cpq-platform/engine";
import { createTranslator, type useTranslations } from "next-intl";
import { describe, expect, it } from "vitest";
import { fieldWords, optionsChange } from "@/lib/model/field-words";
import { modelWords } from "@/lib/model/words";
import messages from "@/messages/it.json";

const translator = (namespace: "Compare" | "Map") =>
  createTranslator({ locale: "it", messages: messages as never, namespace: namespace as never }) as never;
const t = translator("Compare") as ReturnType<typeof useTranslations<"Compare">>;
const tm = translator("Map") as ReturnType<typeof useTranslations<"Map">>;
const model = {
  modules: [],
  attributes: [],
  formulas: [],
  rules: [],
  constraints: [],
} as unknown as DraftDocument["model"];
const words = modelWords(model, tm, "it");
const fields = fieldWords(words, words, t, tm, "it");
const option = (id: string, label: string, swatch?: string) => ({ id, label, swatch });

describe("the options of a choice, before and after", () => {
  it("names the ones that came, went or changed name", () => {
    const before = [option("cromo", "Cromo"), option("nero", "Nero")];
    const after = [option("nero", "Nero opaco"), option("ottone", "Ottone"), option("bronzo", "Bronzo")];
    expect(optionsChange(before, after, t)).toBe(
      "aggiunge Ottone, Bronzo · toglie Cromo · «Nero» diventa «Nero opaco»",
    );
  });
  it("counts the ones past the sixth, and says when only their look changes", () => {
    const many = Array.from({ length: 8 }, (_, i) => option(`o${i}`, `Opzione ${i}`));
    expect(optionsChange([], many, t)).toMatch(/^aggiunge Opzione 0, .*Opzione 5 e altre 2$/);
    expect(optionsChange([option("nero", "Nero", "#000000")], [option("nero", "Nero", "#111111")], t)).toBe(
      "stesse opzioni, cambia come si presentano",
    );
  });
});

describe("a field in words", () => {
  const pair = (field: string, before: unknown, after: unknown) =>
    fields.pair(
      { id: "x", kind: "priceRule", change: "modified", before: { [field]: before }, after: { [field]: after } },
      field,
    );
  it("writes money, percentages and lists without their code", () => {
    expect(pair("amount", 5500, "6000")).toEqual(["55,00", "60,00"]);
    expect(pair("basisPoints", 1000, 1250)).toEqual(["10%", "12,5%"]);
    expect(pair("tiers", undefined, [{ minQuantity: 2, basisPoints: 100 }])).toEqual(["—", "cambia"]);
  });
  it("never shows the name a field has in the code", () => {
    expect(fields.name("attribute", "options")).toBe("Opzioni");
    expect(fields.name("priceRule", "divisor")).toBe("Altri dettagli");
  });
});
