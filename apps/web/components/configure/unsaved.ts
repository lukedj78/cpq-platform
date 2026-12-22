import type { Selections } from "@cpq-platform/engine";
import { useEffect } from "react";

/**
 * Whether two sets of choices are the same, whatever order they were made in: the database gives a saved
 * configuration's back in an order of its own, and a choice taken back and made again goes last.
 */
export function sameChoices(a: Selections, b: Selections): boolean {
  const made = (s: Selections) => JSON.stringify(Object.entries(s).sort(([x], [y]) => (x < y ? -1 : 1)));
  return made(a) === made(b);
}

/** While `unsaved`, the browser asks, in its own words, before reloading or closing the page throws the choices away. */
export function useLeaveWarning(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [unsaved]);
}
