import type { Db } from "@cpq-platform/db";
import { buildScene, compile, describeVisual, sectionOf } from "@cpq-platform/engine";
import { type QuoteView, type ServiceContext, sceneService } from "@cpq-platform/services";

/** A position's plan for the PDF (F3.8.3): the section the configurator draws, from the same frozen choices. */
export interface QuotePlan {
  bounds: { min: [number, number]; max: [number, number] };
  depth: [number, number];
  height: number;
  shapes: { points: [number, number][]; seeThrough: boolean; scenery: boolean }[];
  swings: { pivot: [number, number]; closed: [number, number]; open: [number, number]; sweep: 0 | 1 }[];
  slides: { from: [number, number]; to: [number, number] }[];
}

/** What the PDF shows of a position's product: its 3D picture frozen with the quote (F3.10.7) and its plan. */
export interface QuoteDrawing {
  number: number;
  product: string;
  picture: Buffer | null;
  plan: QuotePlan | null;
}

/** The plan of a position, or null when its pack draws nothing for it. */
async function planOf(db: Db, ctx: ServiceContext, p: QuoteView["positions"][number]): Promise<QuotePlan | null> {
  const library = await sceneService.partLibrary(db, ctx, p.productId, p.modelVersionId).catch(() => null);
  if (!library) return null;
  const visual = describeVisual(compile(p.document.model), p.selections);
  if ("error" in visual) return null;
  const scene = buildScene(visual, library);
  const section = sectionOf(scene);
  if (!section) return null;
  const clear = new Set(
    Object.entries(scene.materials)
      .filter(([, m]) => (m.alpha ?? 1) < 0.5)
      .map(([k]) => k),
  );
  return {
    bounds: section.bounds,
    depth: section.depth,
    height: section.height,
    shapes: section.shapes.map((s) => ({ points: s.points, seeThrough: clear.has(s.material), scenery: s.scenery })),
    swings: section.swings,
    slides: section.slides,
  };
}

/**
 * Every position that has something to show: the picture of its product frozen when it was added, and its plan, from
 * the scene of the version it was frozen on built from its frozen choices and cut at mid height. Deterministic like
 * the rest: the same quote always draws the same plans and shows the same pictures.
 */
export async function quoteDrawings(
  db: Db,
  ctx: ServiceContext,
  quote: QuoteView,
  picture: (positionId: string) => Promise<Buffer | null> = async () => null,
): Promise<QuoteDrawing[]> {
  const out: QuoteDrawing[] = [];
  for (const p of quote.positions) {
    const [plan, image] = await Promise.all([planOf(db, ctx, p), picture(p.id)]);
    if (plan || image) out.push({ number: p.number, product: p.productName, picture: image, plan });
  }
  return out;
}
