import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteShell } from "@/components/site/site-shell";

/** Out of search engines until the launch: the legal pages still miss the company's details. Remove it to launch. */
export const metadata: Metadata = { robots: { index: false } };

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
