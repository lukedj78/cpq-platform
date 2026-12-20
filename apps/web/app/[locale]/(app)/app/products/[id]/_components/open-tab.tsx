"use client";

import { Button } from "@cpq-platform/ui/components/button";
import type { ComponentProps } from "react";
import { type StudioTab, useStudio } from "./studio-context";

/** A button that opens another tab of the studio, from a server-rendered tab (the overview). */
export function OpenTab({ tab, ...props }: Omit<ComponentProps<typeof Button>, "onClick"> & { tab: StudioTab }) {
  const { openTab } = useStudio();
  return <Button {...props} onClick={() => openTab(tab)} />;
}
