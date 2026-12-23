import { registerOTel } from "@vercel/otel";
import type { Instrumentation } from "next";

/**
 * OpenTelemetry traces (F2.8): Next's own spans (each request, render and route handler) plus ours, `engine.run` around
 * every evaluation and price. Vercel collects them when the project has a trace drain or an observability integration;
 * elsewhere `OTEL_EXPORTER_OTLP_ENDPOINT` names the collector. With neither, spans are made and dropped.
 */
export function register() {
  registerOTel({ serviceName: "cpq-platform" });
}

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
