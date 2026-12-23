"use client";

import type { Capability, TenantDefaults } from "@cpq-platform/services";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Field, FieldDescription, FieldLabel } from "@cpq-platform/ui/components/field";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { Switch } from "@cpq-platform/ui/components/switch";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { saveTenantsAction } from "../actions";
import { SettingsForm, useSettingsDraft } from "./settings-form";

const names: Record<Capability, string> = {
  cpq: "CPQ",
  eve: "eve",
  widget: "Widget",
  api: "API",
  sdk: "SDK",
  mcp: "MCP",
};

type Props = {
  values: TenantDefaults;
  plans: TenantDefaults["plan"][];
  trialDays: TenantDefaults["trialDays"][];
  regions: TenantDefaults["region"][];
  packs: { id: string; name: string }[];
  capabilities: Capability[];
  canSave: boolean;
  timeZone: string;
  updatedAt: string | null;
  updatedByName: string | null;
};

/** Board P25's fields: plan, trial, region and pack, then the functions a new tenant starts with. */
export function TenantsForm({
  values,
  plans,
  trialDays,
  regions,
  packs,
  capabilities,
  canSave,
  timeZone,
  ...last
}: Props) {
  const t = useTranslations("PlatformSettings.tenants");
  const planNames = useTranslations("PlatformTenants.plans");
  const regionNames = useTranslations("PlatformTenant.regions");
  const form = useSettingsDraft(values, { at: last.updatedAt, by: last.updatedByName }, saveTenantsAction);
  const { draft, set, wrong } = form;
  const id = useId();
  const on = capabilities.filter((c) => draft.capabilities[c]);
  const off = capabilities.filter((c) => !draft.capabilities[c]);
  return (
    <SettingsForm form={form} canSave={canSave} timeZone={timeZone} phoneBar>
      <div className="grid grid-cols-2 gap-4 max-md:grid-cols-1">
        <Field>
          <FieldLabel htmlFor={`${id}-plan`}>{t("plan")}</FieldLabel>
          <NativeSelect
            id={`${id}-plan`}
            width="full"
            disabled={!canSave}
            aria-invalid={wrong === "plan" || undefined}
            value={draft.plan}
            onChange={(e) => set("plan", e.target.value as TenantDefaults["plan"])}
          >
            {plans.map((p) => (
              <NativeSelectOption key={p} value={p}>
                {planNames(p)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-trial`}>{t("trial")}</FieldLabel>
          <NativeSelect
            id={`${id}-trial`}
            width="full"
            disabled={!canSave}
            aria-invalid={wrong === "trialDays" || undefined}
            value={String(draft.trialDays)}
            onChange={(e) => set("trialDays", Number(e.target.value) as TenantDefaults["trialDays"])}
          >
            {trialDays.map((n) => (
              <NativeSelectOption key={n} value={String(n)}>
                {n ? t("trialChoice", { n }) : t("noTrial")}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field className="max-md:hidden">
          <FieldLabel htmlFor={`${id}-region`}>{t("region")}</FieldLabel>
          <NativeSelect
            id={`${id}-region`}
            width="full"
            disabled={!canSave || regions.length < 2}
            value={draft.region}
            onChange={(e) => set("region", e.target.value as TenantDefaults["region"])}
          >
            {regions.map((r) => (
              <NativeSelectOption key={r} value={r}>
                {regionNames(r)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldDescription size="hint">{t("regionHint")}</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-pack`}>
            <span className="max-md:hidden">{t("pack")}</span>
            <span className="md:hidden">{t("packShort")}</span>
          </FieldLabel>
          <NativeSelect
            id={`${id}-pack`}
            width="full"
            disabled={!canSave}
            aria-invalid={wrong === "packId" || undefined}
            value={draft.packId ?? ""}
            onChange={(e) => set("packId", e.target.value || null)}
          >
            <NativeSelectOption value="">{t("noPack")}</NativeSelectOption>
            {packs.map((p) => (
              <NativeSelectOption key={p.id} value={p.id}>
                {p.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldDescription size="hint" className="max-md:hidden">
            {t("packHint")}
          </FieldDescription>
        </Field>
      </div>
      <Card size="board" className="max-md:hidden">
        <CardHeader>
          <CardTitle>{t("capabilities")}</CardTitle>
        </CardHeader>
        <CardContent gap="board">
          <ul className="m-0 flex list-none flex-col p-0">
            {capabilities.map((c) => (
              <li key={c} className="flex items-center gap-3 border-b border-(--surface-sunken) py-4">
                <span className="w-30 font-mono font-label">{names[c]}</span>
                <span className="flex-1 text-label text-muted-foreground">{t(`notes.${c}`)}</span>
                <Switch
                  aria-label={names[c]}
                  checked={draft.capabilities[c]}
                  readOnly={!canSave}
                  onCheckedChange={(v) => set("capabilities", { ...draft.capabilities, [c]: v })}
                />
              </li>
            ))}
          </ul>
          <FieldDescription size="hint">{t("capabilitiesHint")}</FieldDescription>
        </CardContent>
      </Card>
      <Card size="board" className="md:hidden">
        <CardHeader>
          <CardTitle>{t("capabilitiesShort")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="m-0 flex list-none flex-col p-0">
            {[
              { list: on, state: t("on") },
              { list: off, state: t("off") },
            ]
              .filter((g) => g.list.length)
              .map((g) => (
                <li key={g.state} className="flex items-center gap-3 border-b border-(--surface-sunken) py-4">
                  <span className="flex-1 text-label text-muted-foreground">
                    {g.list.map((c) => names[c]).join(" · ")}
                  </span>
                  <span className="text-label">{g.state}</span>
                </li>
              ))}
          </ul>
        </CardContent>
      </Card>
    </SettingsForm>
  );
}
