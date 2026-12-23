import { type Attributes, type Span, SpanStatusCode, trace } from "@opentelemetry/api";

/**
 * OpenTelemetry spans around the work worth timing (F2.8). Without a registered provider (tests, scripts) the API is a
 * no-op, so a span costs nothing there. Attributes name things, never people: ids, counts and outcomes only.
 */
const tracer = trace.getTracer("cpq-platform");

/** Runs `fn` inside a span named `name`; a thrown error is recorded on the span (its message masked by the caller). */
export function traced<T>(name: string, attributes: Attributes, fn: (span: Span) => T): T {
  return tracer.startActiveSpan(name, { attributes }, (span) => {
    const fail = (e: unknown) => {
      span.recordException(e instanceof Error ? { name: e.name, message: e.name } : { name: "error" });
      span.setStatus({ code: SpanStatusCode.ERROR });
      span.end();
      throw e;
    };
    try {
      const out = fn(span);
      if (out instanceof Promise)
        return out.then((v) => {
          span.end();
          return v;
        }, fail) as T;
      span.end();
      return out;
    } catch (e) {
      return fail(e);
    }
  });
}

/** Sets attributes on the span the caller runs in, when there is one (an API request, under Next's own span). */
export function annotate(attributes: Attributes) {
  trace.getActiveSpan()?.setAttributes(attributes);
}
