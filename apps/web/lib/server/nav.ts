import "server-only";
import {
  configurationService,
  configuratorService,
  customerService,
  dataTableService,
  eveRunsService,
  modelService,
  quoteService,
  type ServiceContext,
  siteRequestService,
} from "@cpq-platform/services";
import { getDb } from "./db";

/** The sidebar's counts; a list the role may not read counts as nothing. */
export async function navCounts(ctx: ServiceContext) {
  const db = getDb();
  const size = (p: Promise<unknown[]>) => p.then((rows) => rows.length).catch(() => undefined);
  const [configurators, products, dataTables, configurations, quotes, customers, siteRequests, reviews, eveAwaiting] =
    await Promise.all([
      size(configuratorService.list(db, ctx)),
      size(modelService.listProducts(db, ctx)),
      size(dataTableService.list(db, ctx)),
      size(configurationService.list(db, ctx)),
      size(quoteService.list(db, ctx)),
      customerService.count(db, ctx).catch(() => undefined),
      // The new ones: the ones waiting for someone.
      siteRequestService
        .list(db, ctx)
        .then((rows) => rows.filter((r) => r.status === "new").length)
        .catch(() => undefined),
      modelService.countInReview(db, ctx).catch(() => undefined),
      // eve's work waiting for a person (board F9), for who may change models.
      eveRunsService
        .summary(db, ctx)
        .then((s) => s.awaiting)
        .catch(() => undefined),
    ]);
  return {
    configurators,
    products,
    dataTables,
    configurations,
    quotes,
    customers,
    siteRequests,
    reviews,
    eveAwaiting,
  };
}
