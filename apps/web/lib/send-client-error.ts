import { type ClientErrorReport, MAX_REPORTS_PER_PAGE } from "./client-errors";

let sent = 0;

/** Sends a browser's error to the server's log (F2.8.1), a few per load at most. The server masks its text again. */
export function sendClientError(kind: ClientErrorReport["kind"], reason: unknown) {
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
}
