"use client";

import { useTranslations } from "next-intl";
import type { DataTableResult } from "../actions";

/** Why a table was not saved, in words: the cell, the column or the rule it broke. */
export function useTableFailure() {
  const t = useTranslations("DataTables.errors");
  return (r: Extract<DataTableResult, { ok: false }>): string => {
    const p = r.problem;
    if (!p) return r.code === "conflict" ? t("taken") : r.code === "forbidden" ? t("forbidden") : t("generic");
    switch (p.field) {
      case "cell":
        return t("cell", { row: p.row + 1, column: p.column + 1 });
      case "duplicate":
        return t("duplicate", { row: p.row + 1 });
      case "column":
        return t("column", { column: p.column + 1 });
      default:
        return t(p.field);
    }
  };
}
