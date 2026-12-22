"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { useTranslations } from "next-intl";
import { AttributesTab } from "./attributes-tab";
import { FormulasTab } from "./formula-editor";
import { LogicTab } from "./logic-tab";

/** The draft as lists: attributes, Rules, Constraints and formulas. */
export function ElementTables() {
  const t = useTranslations("Studio");
  return (
    <Tabs defaultValue="attributes">
      <TabsList>
        <TabsTrigger value="attributes">{t("tabs.attributes")}</TabsTrigger>
        <TabsTrigger value="rules">{t("tabs.rules")}</TabsTrigger>
        <TabsTrigger value="constraints">{t("tabs.constraints")}</TabsTrigger>
        <TabsTrigger value="formulas">{t("tabs.formulas")}</TabsTrigger>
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
      <TabsContent value="formulas">
        <FormulasTab />
      </TabsContent>
    </Tabs>
  );
}
