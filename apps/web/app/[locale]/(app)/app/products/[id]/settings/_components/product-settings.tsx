"use client";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import { buttonClass } from "@cpq-platform/ui/components/button-variants";
import { Field, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Tabs, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { FramePage } from "@/components/app/app-frame";
import { Link, useRouter } from "@/i18n/navigation";
import { changeProductAction, renameProductAction } from "../../../actions";
import { STUDIO_TABS, studioTabHref } from "../../versions/_components/version-history";

/**
 * Board D22: the product's name (in the catalogue now, in the draft for the next version), its code (the model id the
 * engine and the API use, never changed) and «Archivia il prodotto», which takes it out of the catalogue, the product
 * choice and the widget. It comes back from the catalogue's «Archiviati».
 */
export function ProductSettings({
  productId,
  code,
  name,
  canEdit,
}: {
  productId: string;
  code: string;
  name: string;
  canEdit: boolean;
}) {
  const t = useTranslations("ProductSettings");
  const ts = useTranslations("Studio");
  const router = useRouter();
  const id = useId();
  const studio = `/app/products/${productId}`;
  const [value, setValue] = useState(name);
  const [problem, setProblem] = useState<"name" | "save" | "archive" | null>(null);
  const [pending, start] = useTransition();

  const save = () => {
    if (!value.trim()) return setProblem("name");
    start(async () => {
      const r = await renameProductAction(productId, value);
      setProblem(r.ok ? null : "save");
      if (r.ok) router.refresh();
    });
  };
  const archive = () =>
    start(async () => {
      const r = await changeProductAction(productId, "archive");
      if (!r.ok) return setProblem("archive");
      router.push("/app/products/archived");
    });
  const saveButton = (size?: "bar") => (
    <Button size={size} disabled={!canEdit || pending} onClick={save}>
      {t("save")}
    </Button>
  );

  /** Board D33 opens over the product's overview. */
  const modelFile = (
    <Link href={`${studio}?model=export`} className={buttonClass({ variant: "outline" })}>
      <Icon name="file-text" />
      {t("modelFile")}
    </Link>
  );

  return (
    <>
      <FramePage crumb={[{ label: code, href: studio }, t("crumb")]} title={t("crumb")} detail={code} back={studio} />
      <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
        <PageHeader
          className="max-md:hidden"
          eyebrow={code}
          title={name}
          actions={
            <>
              {modelFile}
              {saveButton()}
            </>
          }
        />
        <Tabs
          value="settings"
          onValueChange={(tab) => router.push(studioTabHref(productId, String(tab)))}
          className="max-md:hidden"
        >
          <TabsList variant="page">
            {STUDIO_TABS.map((tab) => (
              <TabsTrigger key={tab} value={tab}>
                {ts(`tabs.${tab}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="grid grid-cols-2 items-start gap-5 max-md:grid-cols-1 max-md:gap-3.5">
          <div className="flex flex-col gap-4">
            <Field data-invalid={problem === "name" || undefined}>
              <FieldLabel htmlFor={`${id}-name`}>{t("name")}</FieldLabel>
              <Input
                id={`${id}-name`}
                value={value}
                readOnly={!canEdit}
                aria-invalid={problem === "name" || undefined}
                onChange={(e) => setValue(e.target.value)}
              />
              {problem === "name" ? <FieldError>{t("nameRequired")}</FieldError> : null}
              {problem === "save" ? <FieldError>{t("saveFailed")}</FieldError> : null}
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-code`}>{t("code")}</FieldLabel>
              <Input id={`${id}-code`} mono readOnly value={code} />
              <FieldDescription size="hint" className="max-md:hidden">
                {t("codeHint")}
              </FieldDescription>
            </Field>
          </div>
          {canEdit ? (
            <Alert variant="destructive">
              <AlertTitle>{t("archiveTitle")}</AlertTitle>
              <AlertDescription>
                {t("archiveText")}
                {problem === "archive" ? <FieldError>{t("archiveFailed")}</FieldError> : null}
              </AlertDescription>
              <AlertAction>
                <Button variant="destructive-outline" disabled={pending} onClick={archive}>
                  <Icon name="archive" />
                  {t("archive")}
                </Button>
              </AlertAction>
            </Alert>
          ) : null}
        </div>
        <Link
          href={`${studio}?model=export`}
          className={buttonClass({ variant: "link", size: "inline", className: "self-start md:hidden" })}
        >
          {t("modelFile")}
        </Link>
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
          {saveButton("bar")}
        </div>
      </main>
    </>
  );
}
