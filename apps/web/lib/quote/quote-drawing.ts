import type { Db } from "@cpq-platform/db";
import { buildScene, compile, describeVisual, sectionOf } from "@cpq-platform/engine";
import { type QuoteView, type ServiceContext, sceneService } from "@cpq-platform/services";

/** A position's plan for the PDF (F3.8.3): the section the configurator draws, from the same frozen choices. */
export interface QuoteDrawing {
  number: number;
  product: string;
  bounds: { min: [number, number]; max: [number, number] };
  depth: [number, number];
  height: number;
  shapes: { points: [number, number][]; seeThrough: boolean; scenery: boolean }[];
  swings: { pivot: [number, number]; closed: [number, number]; open: [number, number]; sweep: 0 | 1 }[];
  slides: { from: [number, number]; to: [number, number] }[];
}

/**
 * Every position that has a 3D in its pack, as its plan: the scene of the version it was frozen on, built from its
 * frozen choices and cut at mid height. Deterministic like the rest: the same quote always draws the same plans.
 * A position whose product draws nothing (no part library, no scene) has none.
 */
export async function quoteDrawings(db: Db, ctx: ServiceContext, quote: QuoteView): Promise<QuoteDrawing[]> {
  const out: QuoteDrawing[] = [];
  for (const p of quote.positions) {
    const library = await sceneService.partLibrary(db, ctx, p.productId, p.modelVersionId).catch(() => null);
    if (!library) continue;
    const visual = describeVisual(compile(p.document.model), p.selections);
    if ("error" in visual) continue;
    const scene = buildScene(visual, library);
    const section = sectionOf(scene);
    if (!section) continue;
    const clear = new Set(
      Object.entries(scene.materials)
        .filter(([, m]) => (m.alpha ?? 1) < 0.5)
        .map(([k]) => k),
    );
    out.push({
      number: p.number,
      product: p.productName,
      bounds: section.bounds,
      depth: section.depth,
      height: section.height,
      shapes: section.shapes.map((s) => ({ points: s.points, seeThrough: clear.has(s.material), scenery: s.scenery })),
      swings: section.swings,
      slides: section.slides,
    });
  }
  return out;
}
