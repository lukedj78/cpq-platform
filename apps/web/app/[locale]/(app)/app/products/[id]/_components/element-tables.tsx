"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { cn } from "@cpq-platform/ui/lib/cn";
import { useTranslations } from "next-intl";
import { AttributesTab } from "./attributes-tab";
import { Diagnostics } from "./diagnostics";
import { LogicTab } from "./logic-tab";
import { useStudio } from "./studio-context";

/** The draft as lists: attributes, Rules and Constraints, with the engine's findings beside them unless the page has a panel for those. */
export function ElementTables({ verdict = true }: { verdict?: boolean }) {
  const t = useTranslations("Studio");
  const { draft } = useStudio();
  return (
    <div className={cn("grid gap-6", verdict && "lg:grid-cols-[1fr_18rem]")}>
      <Tabs defaultValue="attributes">
        <TabsList>
          <TabsTrigger value="attributes">{t("tabs.attributes")}</TabsTrigger>
          <TabsTrigger value="rules">{t("tabs.rules")}</TabsTrigger>
          <TabsTrigger value="constraints">{t("tabs.constraints")}</TabsTrigger>
        </TabsList>
        <TabsContent value="attributes">
          <AttributesTab />
        </TabsContent>
        <TabsContent value="rules">
          <LogicTab kind="rules" />
        </TabsContent>
        <TabsContent value="constraints">
          <LogicTab kind="constraints" />
        </TabsContent>
      </Tabs>
      {verdict ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("diagnostics")}</CardTitle>
            <CardDescription>{draft.publishable ? t("publishable") : t("notPublishable")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Diagnostics model={draft.document.model} diagnostics={draft.diagnostics} />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
