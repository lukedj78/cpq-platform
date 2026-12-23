"use client";

import { useEffect } from "react";
import { type ClientErrorReport, MAX_REPORTS_PER_PAGE } from "@/lib/client-errors";

/**
 * Sends the page's uncaught errors and unhandled rejections to the server's log (F2.8.1), a few per load at most. Renders
 * nothing. The server masks the text again and keeps the page as a pattern; nothing here identifies the person.
 */
export function ClientErrorReporter() {
  useEffect(() => {
    let sent = 0;
    const send = (kind: ClientErrorReport["kind"], reason: unknown) => {
      if (sent >= MAX_REPORTS_PER_PAGE) return;
      sent += 1;
      const error = reason instanceof Error ? reason : null;
      const report = {
        kind,
        name: error?.name ?? typeof reason,
        message: error?.message ?? String(reason),
        stack: error?.stack,
        page: window.location.pathname,
      };
      const body = JSON.stringify(report);
      if (!navigator.sendBeacon?.("/api/client-errors", new Blob([body], { type: "application/json" })))
        fetch("/api/client-errors", { method: "POST", body, keepalive: true }).catch(() => {});
    };
    const onError = (e: ErrorEvent) => send("error", e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => send("unhandledrejection", e.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
