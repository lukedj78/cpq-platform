"use client";

import type { DraftView } from "@cpq-platform/services";
import { createContext, useContext } from "react";

export interface StudioState {
  productId: string;
  draft: DraftView;
  canEdit: boolean;
  /** Sends one model command; true when the engine accepted it. */
  apply: (command: unknown) => Promise<boolean>;
  pending: boolean;
  /** Switches the studio to one of its tabs (the overview's "See changes"). */
  openTab: (tab: StudioTab) => void;
}

export type StudioTab = "overview" | "pricing" | "drawing" | "tests" | "versions" | "settings";

export const StudioContext = createContext<StudioState | null>(null);

export function useStudio() {
  const s = useContext(StudioContext);
  if (!s) throw new Error("useStudio must be used inside the Studio");
  return s;
}
