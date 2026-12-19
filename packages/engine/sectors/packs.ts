/**
 * Industry Packs (ADR 0011): ready-made models a tenant can start from. Sector knowledge lives
 * here as data; the engine in src/ never imports it. Each pack is a complete draft document.
 */
import { type DraftDocument, DraftDocumentSchema } from "../src/commands.ts";
import { pergolaModel, pergolaPriceList } from "./pergola.ts";
import { windowModel, windowPriceList2026, windowPriceList2027, windowPriceListDealer } from "./window.ts";

export interface IndustryPack {
  /** Stable id: sector/product. */
  id: string;
  sector: string;
  document: DraftDocument;
}

/**
 * A draft keys its price lists by id, while a sector file may carry several versions of one list
 * (the engine picks by date and customer). In a pack each later version gets its own id.
 */
function distinctIds(lists: DraftDocument["priceLists"]): DraftDocument["priceLists"] {
  const seen = new Set<string>();
  return lists.map((l) => {
    const id = seen.has(l.id) ? `${l.id}_v${l.version}` : l.id;
    seen.add(id);
    return { ...l, id };
  });
}

const pack = (id: string, sector: string, model: unknown, priceLists: unknown[]): IndustryPack => {
  const parsed = DraftDocumentSchema.parse({ model, priceLists });
  const document = { ...parsed, priceLists: distinctIds(parsed.priceLists) };
  // The visual description has no editing command yet: a pack enters the studio without it.
  delete document.model.visual;
  return { id, sector, document };
};

export const industryPacks: IndustryPack[] = [
  pack("tende-pergole/tenda_pergola", "tende-pergole", pergolaModel, [pergolaPriceList]),
  pack("serramenti/finestra", "serramenti", windowModel, [
    windowPriceList2026,
    windowPriceList2027,
    windowPriceListDealer,
  ]),
];

export const findPack = (id: string) => industryPacks.find((p) => p.id === id);
