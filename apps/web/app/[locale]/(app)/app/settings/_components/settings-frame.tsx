"use client";

import { useSelectedLayoutSegments } from "next/navigation";
import type { ReactNode } from "react";

/** The settings' title and sections round the open one; a person's page (board C25) stands on its own, without them. */
export function SettingsFrame({ title, nav, children }: { title: ReactNode; nav: ReactNode; children: ReactNode }) {
  const [section, below] = useSelectedLayoutSegments();
  if (section === "members" && below) return children;
  return (
    <>
      {title}
      <div className="flex flex-1 gap-10">
        {nav}
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>
    </>
  );
}
