"use client";

import { Card } from "@cpq-platform/ui/components/card";
import { useEffect, useRef } from "react";

/** The snippet a customer pastes, run on our own page: Valbrina's window, from the same `widget.js` (ADR 0019). */
export function LiveWidget({ lang, title }: { lang: string; title: string }) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = place.current;
    if (!box) return;
    const script = document.createElement("script");
    script.src = "/widget.js";
    Object.assign(script.dataset, { org: "valbrina", product: "finestra", lang, title });
    box.append(script);
    return () => {
      // A script still on its way does nothing once it has no organization.
      delete script.dataset.org;
      box.replaceChildren();
    };
  }, [lang, title]);
  return (
    <Card padding="none" className="h-211.5 overflow-y-auto">
      <div ref={place} className="mx-auto w-full max-w-97.5" />
    </Card>
  );
}
