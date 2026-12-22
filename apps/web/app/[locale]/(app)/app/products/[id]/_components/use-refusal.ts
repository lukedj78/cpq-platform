"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";

/** What an action on the draft answers when it does not go through. */
export interface Refused {
  ok: false;
  code?: string;
  message: string;
  details?: unknown;
}

/** Why a change did not go through, in the modeler's language and with what to do; the engine's words only for the rest. */
export function useRefusal() {
  const t = useTranslations("Studio");
  return useCallback(
    (r: Refused): string => {
      const details = (r.details ?? {}) as { code?: string; failing?: unknown[]; diagnostics?: unknown[] };
      if (details.code === "duplicate_id") return t("refused.duplicate");
      if (details.failing) return t("refused.tests", { count: details.failing.length });
      if (details.diagnostics) return t("refused.errors");
      if (r.code === "not_found" || r.code === "conflict" || r.code === "forbidden") return t(`refused.${r.code}`);
      return t("error", { message: r.message });
    },
    [t],
  );
}
