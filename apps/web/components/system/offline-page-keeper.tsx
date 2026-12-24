"use client";

import { useEffect } from "react";

/** Registers the service worker that keeps the offline page (board Z6). Not in development, where files change. */
export function OfflinePageKeeper() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    // Not on a customer's site, inside the widget's frame.
    if (window.top !== window.self) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
