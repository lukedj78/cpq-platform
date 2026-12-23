import type { Instrumentation } from "next";

/**
 * Every server error, as one structured line (F2.8): the request's id, its method and the route's pattern (never the
 * path itself, which can carry a token, nor its query), and the error without personal data.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const { errorFields, log, requestIdOf } = await import("./lib/server/log");
  log("error", "request failed", {
    requestId: requestIdOf(request.headers),
    method: request.method,
    route: context.routePath,
    kind: context.routeType,
    ...errorFields(error),
  });
};
