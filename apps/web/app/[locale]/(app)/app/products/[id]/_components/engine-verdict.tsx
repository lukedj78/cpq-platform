"use client";

import type { DraftDiagnostic, DraftDocument } from "@cpq-platform/engine";
import { Button } from "@cpq-platform/ui/components/button";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { type ElementRef, elementOf } from "@/lib/model/graph";
import { useShortcut } from "@/lib/use-shortcut";
import { Diagnostics } from "./diagnostics";

/** What the engine says of the whole draft, as every view shows it. */
export interface Verdict {
  model: DraftDocument["model"];
  diagnostics: DraftDiagnostic[];
  /** Where a finding opens its element; on the map in the editor when the view has no place for it. */
  onOpen?: (ref: ElementRef) => void;
}

/**
 * How many errors and warnings the draft has, the same in every view (F3.2.3): it opens the list, and a finding opens
 * its element on the map.
 */
export function EngineVerdict({ productId, model, diagnostics, onOpen }: Verdict & { productId: string }) {
  const t = useTranslations("Map");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const errors = diagnostics.filter((d) => d.level === "error").length;
  const warnings = diagnostics.length - errors;
  // Board C31: the draft is always checked; the key opens what the engine found.
  useShortcut("mod+enter", () => setOpen(true), { enabled: diagnostics.length > 0 });
  if (!diagnostics.length) return <span className="text-success">● {t("cleanTitle")}</span>;
  return (
    <>
      <Button variant="link" size="inline" onClick={() => setOpen(true)}>
        {errors ? <span className="text-destructive">● {t("errors", { count: errors })}</span> : null}
        {warnings ? <span className="text-warning">● {t("warnings", { count: warnings })}</span> : null}
      </Button>
      <ResponsiveDialog open={open} onOpenChange={setOpen} title={t("verdict")}>
        <div className="flex flex-col gap-3 pb-6">
          <Diagnostics
            model={model}
            diagnostics={diagnostics}
            onOpen={(d) => {
              const ref = elementOf(model, d);
              if (!ref) return;
              setOpen(false);
              if (onOpen) onOpen(ref);
              else router.push(`/app/products/${productId}/editor?el=${ref.kind}:${ref.id}`);
            }}
          />
        </div>
      </ResponsiveDialog>
    </>
  );
}
