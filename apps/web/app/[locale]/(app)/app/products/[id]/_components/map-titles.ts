import type { FlowTitleItem } from "@cpq-platform/ui/components/flow";
import type { ColumnTitle } from "@/lib/model/graph";
import type { ModelWords } from "../editor/_components/use-model-words";

/** The names of a map's columns, for `Flow`. */
export const titlesOf = (
  titles: { title: ColumnTitle; x: number; y: number }[] | undefined,
  words: ModelWords,
  width: number,
): FlowTitleItem[] =>
  (titles ?? []).map((c) => ({ id: `${c.title}-${c.x}`, x: c.x, y: c.y, width, title: words.column(c.title) }));
