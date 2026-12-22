"use client";

import type { DraftDocument } from "@cpq-platform/engine";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { modelWords } from "@/lib/model/words";

export type { ModelWords, Rule } from "@/lib/model/words";

/** `modelWords` in the page's language. */
export function useModelWords(model: DraftDocument["model"]) {
  const t = useTranslations("Map");
  const locale = useLocale();
  return useMemo(() => modelWords(model, t, locale), [model, t, locale]);
}
