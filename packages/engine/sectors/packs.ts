/**
 * Industry Packs (ADR 0011): ready-made models a tenant can start from. Sector knowledge lives
 * here as data; the engine in src/ never imports it. Each pack is a complete draft document.
 */
import type { DraftDocument } from "../src/commands.ts";
import { packDraft } from "../src/pack.ts";
import { pergolaModel, pergolaPriceList } from "./pergola.ts";
import { windowModel, windowPriceList2026, windowPriceList2027, windowPriceListDealer } from "./window.ts";

export interface IndustryPack {
  /** Stable id: sector/product. */
  id: string;
  sector: string;
  document: DraftDocument;
}

const pack = (id: string, sector: string, model: unknown, priceLists: unknown[]): IndustryPack => ({
  id,
  sector,
  document: packDraft(model, priceLists),
});

export const industryPacks: IndustryPack[] = [
  pack("tende-pergole/tenda_pergola", "tende-pergole", pergolaModel, [pergolaPriceList]),
  pack("serramenti/finestra", "serramenti", windowModel, [
    windowPriceList2026,
    windowPriceList2027,
    windowPriceListDealer,
  ]),
];

export const findPack = (id: string) => industryPacks.find((p) => p.id === id);
