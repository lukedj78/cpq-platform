"use client";

import type { PackUpdateBlock } from "@cpq-platform/services";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { buttonClass } from "@cpq-platform/ui/components/button-variants";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Checkbox } from "@cpq-platform/ui/components/checkbox";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Label } from "@cpq-platform/ui/components/label";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { RadioGroup, RadioGroupItem } from "@cpq-platform/ui/components/radio-group";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { FramePage } from "@/components/app/app-frame";
import { Link, useRouter } from "@/i18n/navigation";
import { createPackDraftAction } from "../../../actions";

/** One change of the pack, worded on the server. */
export interface PackUpdateRow {
  key: string;
  change: "added" | "modified" | "removed";
  conflict: boolean;
  title: string;
  /** What the pack does to it. */
  pack: string;
  /** What the tenant did to it, for a conflict. */
  mine: string | null;
  /** Whether the pack's side alone applies cleanly to the product (not for a conflict). */
  valid: boolean | null;
}

type Side = "pack" | "mine";

const tone = { added: "violet", modified: "solid", removed: "destructive" } as const;

/** Wireframe D46: compare the pack's changes with the tenant's own, choose, and make a new draft of it. */
export function PackUpdate({
  productId,
  code,
  pack,
  from,
  to,
  base,
  draftNumber,
  keptMine,
  blocked,
  openDraft,
  rows,
}: {
  productId: string;
  code: string;
  pack: string;
  from: number;
  to: number;
  /** The published version the draft starts from. */
  base: number | null;
  draftNumber: number | null;
  keptMine: number;
  blocked: PackUpdateBlock | null;
  openDraft: number | null;
  rows: PackUpdateRow[];
}) {
  const t = useTranslations("PackUpdate");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // A conflict keeps the tenant's side until they choose; any other change of the pack is taken.
  const [choices, setChoices] = useState<Record<string, Side>>(() =>
    Object.fromEntries(rows.map((r) => [r.key, r.conflict ? "mine" : "pack"])),
  );
  const conflicts = rows.filter((r) => r.conflict);
  const changes = rows.filter((r) => !r.conflict);
  const set = (key: string, side: Side) => setChoices((c) => ({ ...c, [key]: side }));
  const taken = Object.values(choices).some((s) => s === "pack");

  const create = () =>
    startTransition(async () => {
      setError(null);
      const r = await createPackDraftAction(productId, choices);
      if (!r.ok) {
        setError(r.message);
        return;
      }
      router.push(`/app/products/${productId}`);
      router.refresh();
    });

  const kind = (r: PackUpdateRow) => <Badge variant={tone[r.change]}>{t(`change.${r.change}`)}</Badge>;
  const sides = (r: PackUpdateRow, phone: boolean) => (
    <RadioGroup
      value={choices[r.key]}
      onValueChange={(v) => set(r.key, v as Side)}
      orientation={phone ? "vertical" : "horizontal"}
      gap={phone ? 8 : 18}
      aria-label={r.title}
      disabled={blocked !== null}
    >
      {(["mine", "pack"] as const).map((side) => (
        <Label key={side} variant={phone ? "choice" : "default"} weight="regular" gap={8}>
          <RadioGroupItem variant="check" value={side} />
          {t(`side.${side}`)}
        </Label>
      ))}
    </RadioGroup>
  );
  const take = (r: PackUpdateRow) => (
    <Checkbox
      checked={choices[r.key] === "pack"}
      onCheckedChange={(on) => set(r.key, on ? "pack" : "mine")}
      aria-label={t("take", { title: r.title })}
      disabled={blocked !== null}
    />
  );

  const action =
    blocked === "update_draft" ? (
      <Alert appearance="accent">
        <Icon name="info" />
        <AlertTitle>{t("blocked.updateDraft", { number: openDraft ?? 0 })}</AlertTitle>
        <AlertDescription>{t("blocked.updateDraftText", { base: base ?? 0 })}</AlertDescription>
        <AlertAction data-placement="below">
          <Link href={`/app/products/${productId}/editor`} className={buttonClass({ variant: "outline" })}>
            {t("blocked.updateDraftAction")}
          </Link>
        </AlertAction>
      </Alert>
    ) : blocked === "open_draft" ? (
      <Alert variant="warning" appearance="soft">
        <Icon name="triangle-alert" />
        <AlertTitle>{t("blocked.openDraft", { number: openDraft ?? 0 })}</AlertTitle>
        <AlertDescription>{t("blocked.openDraftText")}</AlertDescription>
        <AlertAction data-placement="below">
          <Link href={`/app/products/${productId}`} className={buttonClass({ variant: "outline" })}>
            {t("blocked.openDraftAction")}
          </Link>
        </AlertAction>
      </Alert>
    ) : blocked === "unpublished" ? (
      <Alert variant="warning" appearance="soft">
        <Icon name="triangle-alert" />
        <AlertTitle>{t("blocked.unpublished")}</AlertTitle>
        <AlertDescription>{t("blocked.unpublishedText")}</AlertDescription>
      </Alert>
    ) : (
      <Button className="w-full max-md:hidden" disabled={pending || !taken} onClick={create}>
        <Icon name="arrow-up" />
        {t("create")}
      </Button>
    );

  return (
    <>
      <FramePage
        crumb={[{ label: code, href: `/app/products/${productId}` }, t("crumb")]}
        title={t("crumb")}
        detail={t("phoneDetail", { pack, version: to, count: rows.length })}
        back={`/app/products/${productId}`}
      />
      <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
        <PageHeader
          className="max-md:hidden"
          eyebrow={t("eyebrow", { code, pack, version: from })}
          title={t("title", { pack, version: to })}
          status={<Badge variant="solid">{t("count", { count: rows.length })}</Badge>}
          description={t("description", { from, to })}
          actions={
            <Button variant="outline" aria-disabled title={t("soon")}>
              <Icon name="download" />
              {t("notes")}
            </Button>
          }
        />
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{t("error", { message: error })}</AlertDescription>
          </Alert>
        ) : null}
        <div className="flex items-start gap-6 max-md:flex-col max-md:items-stretch max-md:gap-3.5">
          <Card size="board" className="flex-1 max-md:hidden">
            {/* The last row's rule closes the list: the card ends 4px under it. */}
            <CardContent className="-mb-4 flex flex-col">
              {conflicts.length ? (
                <>
                  <CardTitle size="lead">{t("conflicts", { count: conflicts.length })}</CardTitle>
                  {conflicts.map((r) => (
                    <div key={r.key} className="flex gap-3.5 border-b border-border-muted py-4">
                      {kind(r)}
                      <div className="flex flex-1 flex-col gap-1">
                        <span className="font-label">{r.title}</span>
                        <span className="font-mono text-caption leading-4.5 text-muted-foreground">
                          {t("packSays", { text: r.pack })}
                        </span>
                        <span className="font-mono text-caption leading-4.5 text-muted-foreground">
                          {t("mineSays", { text: r.mine ?? "" })}
                        </span>
                        <span className="mt-[7px] pb-0.5">{sides(r, false)}</span>
                      </div>
                      <Badge variant="destructive">{t("conflict")}</Badge>
                    </div>
                  ))}
                </>
              ) : null}
              {changes.length ? (
                <>
                  <CardTitle size="lead" className={conflicts.length ? "mt-4.5 mb-px" : "mb-px"}>
                    {t("changes", { count: changes.length })}
                  </CardTitle>
                  {changes.map((r) => (
                    <div key={r.key} className="flex items-start gap-3.5 border-b border-border-muted py-4">
                      {take(r)}
                      {kind(r)}
                      <div className="flex flex-1 flex-col gap-0.5">
                        <span className="font-label">{r.title}</span>
                        <span className="font-mono text-caption leading-4.5 text-muted-foreground">{r.pack}</span>
                      </div>
                      {r.valid === null ? null : (
                        <Badge variant={r.valid ? "success" : "destructive"}>{t(r.valid ? "valid" : "invalid")}</Badge>
                      )}
                    </div>
                  ))}
                </>
              ) : null}
            </CardContent>
          </Card>
          {conflicts.map((r) => (
            <Card key={r.key} size="report" className="md:hidden">
              <CardContent>
                <div className="flex flex-col gap-1.5">
                  <span className="flex min-h-5.5 items-end gap-1.5">
                    {kind(r)}
                    <Badge variant="destructive">{t("conflict")}</Badge>
                  </span>
                  <span className="font-label">{r.title}</span>
                  <span className="font-mono text-caption leading-4.5 text-muted-foreground">
                    {t("packSays", { text: r.pack })}
                  </span>
                  <span className="font-mono text-caption leading-4.5 text-muted-foreground">
                    {t("mineSays", { text: r.mine ?? "" })}
                  </span>
                  <span className="mt-1">{sides(r, true)}</span>
                </div>
              </CardContent>
            </Card>
          ))}
          {changes.map((r) => (
            <Card key={r.key} size="report" className="md:hidden">
              <CardContent>
                <div className="flex items-start gap-2">
                  {take(r)}
                  <span className="flex flex-1 flex-col items-start gap-1">
                    {kind(r)}
                    <span className="font-label">{r.title}</span>
                    <span className="font-mono text-caption leading-4.5 text-muted-foreground">{r.pack}</span>
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
          <Card
            size="board"
            className={blocked ? "w-110.5 flex-none max-md:w-auto" : "w-110.5 flex-none max-md:hidden"}
          >
            <CardHeader>
              <CardTitle>{t("what")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-3.5">
                {[
                  t("stepDraft", { number: draftNumber ?? 0, base: base ?? 0 }),
                  t("stepInUse", { base: base ?? 0 }),
                  t("stepQuotes"),
                  ...(keptMine ? [t("stepKept", { count: keptMine })] : []),
                ].map((line) => (
                  <span key={line} className="flex items-center gap-2.5 py-1.5">
                    <Icon name="circle-check" tone="success" size={18} />
                    {line}
                  </span>
                ))}
                <span className="flex">{action}</span>
              </div>
            </CardContent>
          </Card>
        </div>
        {blocked === null ? (
          <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
            <Button size="bar" disabled={pending || !taken} onClick={create}>
              <Icon name="arrow-up" />
              {t("create")}
            </Button>
          </div>
        ) : null}
      </main>
    </>
  );
}
