"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { createConfiguratorAction } from "../actions";

/** Wireframe D44: a product line's name and the Industry Pack sector its products start from. */
export function NewConfiguratorButton({
  sectors,
  size,
}: {
  sectors: { id: string; name: string; templates: number }[];
  size?: "bar";
}) {
  const t = useTranslations("Configurators");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [sector, setSector] = useState(sectors[0]?.id ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setPending(true);
    setError(null);
    const r = await createConfiguratorAction({ name, sector: sector || null });
    setPending(false);
    if (!r.ok) return setError(r.code === "conflict" ? t("nameTaken") : t("createError"));
    setOpen(false);
    setName("");
    router.refresh();
  }

  return (
    <>
      <Button size={size} onClick={() => setOpen(true)}>
        <Icon name="plus" />
        {t("new")}
      </Button>
      <ResponsiveDialog open={open} onOpenChange={setOpen} title={t("newTitle")} description={t("newDescription")}>
        <form
          className="pb-4"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <FieldGroup>
            <Field data-invalid={error ? true : undefined}>
              <FieldLabel htmlFor="configurator-name">{t("name")}</FieldLabel>
              <Input
                id="configurator-name"
                required
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("namePlaceholder")}
                aria-invalid={error ? true : undefined}
              />
              {error ? <FieldError>{error}</FieldError> : null}
            </Field>
            <Field>
              <FieldLabel htmlFor="configurator-sector">{t("sector")}</FieldLabel>
              <NativeSelect
                id="configurator-sector"
                width="full"
                value={sector}
                onChange={(e) => setSector(e.target.value)}
              >
                {sectors.map((s) => (
                  <NativeSelectOption key={s.id} value={s.id}>
                    {t("sectorOption", { sector: s.name, templates: s.templates })}
                  </NativeSelectOption>
                ))}
                <NativeSelectOption value="">{t("noSector")}</NativeSelectOption>
              </NativeSelect>
            </Field>
            <Button type="submit" disabled={pending || !name.trim()}>
              {pending ? t("creating") : t("create")}
            </Button>
          </FieldGroup>
        </form>
      </ResponsiveDialog>
    </>
  );
}
