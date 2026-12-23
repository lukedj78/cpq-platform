"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Label } from "@cpq-platform/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@cpq-platform/ui/components/radio-group";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { Textarea } from "@cpq-platform/ui/components/textarea";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { submitting } from "@/lib/form";
import { reviseQuoteAction } from "../../../actions";

type Way = "keep" | "recalculate";

/**
 * «Nuova revisione» (ADR 0022): a sent quote becomes a new draft with the same number. Its positions are copied as
 * they were, or run again with the same choices on the products' latest versions, priced today.
 */
export function NewRevisionButton({ quoteId }: { quoteId: string }) {
  const t = useTranslations("QuoteRevisions");
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [way, setWay] = useState<Way>("recalculate");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const submit = (form: FormData) => {
    setError(null);
    start(async () => {
      const r = await reviseQuoteAction(quoteId, {
        recalculate: way === "recalculate",
        note: String(form.get("note") ?? ""),
      });
      if (r.ok) {
        setOpen(false);
        router.push(`/app/quotes/${r.id}/edit`);
        return;
      }
      setError(
        r.status === "position"
          ? t("errors.position", { position: r.position ?? 0, version: r.version ?? 0 })
          : r.status === "superseded"
            ? t("errors.superseded")
            : r.code === "conflict"
              ? t("errors.status")
              : t("errors.other"),
      );
    });
  };
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Icon name="copy" />
        {t("new")}
      </Button>
      {open ? (
        <ResponsiveDialog
          open={open}
          onOpenChange={setOpen}
          media={<Icon name="copy" />}
          title={t("newTitle")}
          description={t("newText")}
          size="form"
          footer={
            <>
              <Button variant="outline" className="max-md:hidden" onClick={() => setOpen(false)}>
                {t("cancel")}
              </Button>
              <Button type="submit" form={`${id}-form`} disabled={pending}>
                {t("create")}
              </Button>
            </>
          }
        >
          <form id={`${id}-form`} onSubmit={submitting(submit)} className="flex flex-col gap-3.5">
            <RadioGroup<Way> cards value={way} onValueChange={(v) => v && setWay(v)} aria-label={t("way")}>
              {(["recalculate", "keep"] as const).map((w) => (
                <Label key={w} variant="card">
                  <RadioGroupItem value={w} />
                  <span className="grid">
                    <span>{t(`ways.${w}`)}</span>
                    <small className="font-regular text-caption text-muted-foreground">{t(`waysText.${w}`)}</small>
                  </span>
                </Label>
              ))}
            </RadioGroup>
            <Field>
              <FieldLabel htmlFor={`${id}-note`}>{t("note")}</FieldLabel>
              <Textarea id={`${id}-note`} name="note" maxLength={300} placeholder={t("noteHint")} />
            </Field>
            {error ? <FieldError>{error}</FieldError> : null}
          </form>
        </ResponsiveDialog>
      ) : null}
    </>
  );
}

export type CompareSide = {
  revision: number;
  gross: string;
  positions: { number: number; label: string; amount: string }[];
};

/** G16's «Confronta»: two revisions side by side, position by position, then their totals. */
export function CompareButton({
  a,
  b,
  label,
  variant = "ghost",
}: {
  a: CompareSide;
  b: CompareSide;
  label: string;
  variant?: "ghost" | "outline";
}) {
  const t = useTranslations("QuoteRevisions");
  const [open, setOpen] = useState(false);
  const numbers = [...new Set([...a.positions, ...b.positions].map((p) => p.number))].sort((x, y) => x - y);
  const cell = (side: CompareSide, n: number) => side.positions.find((p) => p.number === n);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        {variant === "outline" ? <Icon name="arrow-right-left" /> : null}
        {label}
      </Button>
      {open ? (
        <ResponsiveDialog
          open={open}
          onOpenChange={setOpen}
          media={<Icon name="arrow-right-left" />}
          title={t("compareTitle", { a: a.revision, b: b.revision })}
          size="wide"
          footer={
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t("close")}
            </Button>
          }
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("position")}</TableHead>
                <TableHead>{t("rev", { n: a.revision })}</TableHead>
                <TableHead numeric>{t("amount")}</TableHead>
                <TableHead>{t("rev", { n: b.revision })}</TableHead>
                <TableHead numeric>{t("amount")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {numbers.map((n) => {
                const x = cell(a, n);
                const y = cell(b, n);
                return (
                  <TableRow key={n}>
                    <TableCell mono>{n}</TableCell>
                    <TableCell>{x?.label ?? "—"}</TableCell>
                    <TableCell mono numeric>
                      {x?.amount ?? "—"}
                    </TableCell>
                    <TableCell>{y?.label ?? "—"}</TableCell>
                    <TableCell mono numeric>
                      {y?.amount ?? "—"}
                    </TableCell>
                  </TableRow>
                );
              })}
              <TableRow tone="muted">
                <TableCell colSpan={2}>{t("total")}</TableCell>
                <TableCell mono numeric>
                  {a.gross}
                </TableCell>
                <TableCell />
                <TableCell mono numeric>
                  {b.gross}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </ResponsiveDialog>
      ) : null}
    </>
  );
}
