"use client";

import { useEffect, useRef } from "react";

const typing = (el: Element | null) =>
  el instanceof HTMLElement && (el.isContentEditable || el.matches("input, textarea, select"));
const inDialog = () => document.querySelector("[role=dialog], [role=alertdialog]") !== null;

/**
 * A key of board C31. `mod+` is ⌘ on a Mac and Ctrl elsewhere. A key on its own, and ⌘Z (the field's own there), wait
 * while the person types; every one but `always` waits while a dialog is open. The arrows stay with the control they
 * move, so they act only from the page itself.
 */
export function useShortcut(
  keys: string,
  run: () => void,
  { enabled = true, always = false }: { enabled?: boolean; always?: boolean } = {},
) {
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    if (!enabled) return;
    const parts = keys.split("+");
    const key = parts.at(-1)?.toLowerCase();
    const mod = parts.includes("mod");
    // A sign like «?» is typed with Shift on most keyboards: only a combination says whether it wants it.
    const shift = mod ? parts.includes("shift") : undefined;
    const down = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.altKey || e.key?.toLowerCase() !== key) return;
      if ((e.metaKey || e.ctrlKey) !== mod || (shift !== undefined && e.shiftKey !== shift)) return;
      const at = document.activeElement;
      if (typing(at) && (!mod || key === "z")) return;
      if (key?.startsWith("arrow") && at?.closest("button, a, [role], [tabindex]")) return;
      if (!always && inDialog()) return;
      e.preventDefault();
      latest.current();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [keys, enabled, always]);
}
