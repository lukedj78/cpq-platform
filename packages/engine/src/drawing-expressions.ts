import type { Expr } from "./ast.ts";
import type { DrawingItem, DrawingSpec } from "./schema.ts";

/** Every expression of a drawing, with what it has to give and where it stands: `drawing plan`, `drawing plan:3`. */
export function drawingExpressions(
  drawing: DrawingSpec | undefined,
): { expr: Expr; want: "num" | "bool"; where: string }[] {
  const out: { expr: Expr; want: "num" | "bool"; where: string }[] = [];
  for (const view of drawing?.views ?? []) {
    const own = `drawing ${view.kind}`;
    out.push({ expr: view.w, want: "num", where: own }, { expr: view.h, want: "num", where: own });
    view.items.forEach((item, i) => {
      const where = `${own}:${i + 1}`;
      if (item.when) out.push({ expr: item.when, want: "bool", where });
      for (const expr of measuresOf(item)) out.push({ expr, want: "num", where });
    });
  }
  return out;
}

/** The numbers of an item: its measures, its place, its step. */
export function measuresOf(item: DrawingItem): Expr[] {
  const point = (p: { x: Expr; y: Expr } | undefined) => (p ? [p.x, p.y] : []);
  const own = (): (Expr | undefined)[] => {
    switch (item.k) {
      case "rect":
        return [item.w, item.h, ...(item.at?.k === "point" ? point(item.at) : [])];
      case "circle":
        return [item.d, ...(item.at?.k === "point" ? point(item.at) : [])];
      case "line":
        return [...point(item.from), ...point(item.to)];
      case "text":
        return point(item.at);
      case "dimension":
        return [item.w, item.h, ...point(item.at)];
    }
  };
  const repeat = item.k === "dimension" ? undefined : item.repeat;
  return [...own(), repeat?.count, repeat?.every].filter((e) => e !== undefined);
}
