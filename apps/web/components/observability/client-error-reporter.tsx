"use client";

import { useEffect } from "react";
import { sendClientError } from "@/lib/send-client-error";

/**
 * Sends the page's uncaught errors and unhandled rejections to the server's log (F2.8.1). Renders nothing. The server
 * masks the text again and keeps the page as a pattern; nothing here identifies the person.
 */
export function ClientErrorReporter() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => sendClientError("error", e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => sendClientError("unhandledrejection", e.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
