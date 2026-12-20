import "server-only";
import { configurationService, modelService, quoteService, type ServiceContext } from "@cpq-platform/services";
import { getDb } from "./db";

/** The sidebar's counts; a list the role may not read counts as nothing. */
export async function navCounts(ctx: ServiceContext) {
  const db = getDb();
  const size = (p: Promise<unknown[]>) => p.then((rows) => rows.length).catch(() => undefined);
  const [products, configurations, quotes, reviews] = await Promise.all([
    size(modelService.listProducts(db, ctx)),
    size(configurationService.list(db, ctx)),
    size(quoteService.list(db, ctx)),
    modelService.countInReview(db, ctx).catch(() => undefined),
  ]);
  return { products, configurations, quotes, reviews };
}
