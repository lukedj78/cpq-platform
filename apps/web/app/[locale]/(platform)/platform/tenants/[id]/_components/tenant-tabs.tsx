"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

const tabs = ["overview", "capabilities", "members", "packs", "log"] as const;
type Tab = (typeof tabs)[number];

/** Board P2's tabs; it opens on «Capability e limiti». On a phone, pills for the first three. */
export function TenantTabs({ panels }: { panels: Record<Tab, ReactNode> }) {
  const t = useTranslations("PlatformTenant.tabs");
  return (
    <Tabs defaultValue="capabilities">
      <TabsList variant="page" phone="pills">
        {tabs.map((key) => (
          <TabsTrigger key={key} value={key} className={key === "packs" || key === "log" ? "max-md:hidden" : undefined}>
            {key === "capabilities" ? (
              <>
                <span className="max-md:hidden">{t(key)}</span>
                <span className="md:hidden">{t("capabilitiesShort")}</span>
              </>
            ) : (
              t(key)
            )}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map((key) => (
        <TabsContent key={key} value={key}>
          {panels[key]}
        </TabsContent>
      ))}
    </Tabs>
  );
}
