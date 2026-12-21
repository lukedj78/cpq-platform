"use client";

import { Alert, AlertDescription } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogMedia,
  DialogTitle,
} from "@cpq-platform/ui/components/dialog";
import { Field, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { Switch } from "@cpq-platform/ui/components/switch";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { deprecateVersionAction } from "../../../actions";

/** YYYY-MM-DD of a local day: the day the person picked, not a UTC instant. */
const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Today, then the first day of the next six months; the first of the month after next is proposed (a month's notice). */
function days(today: Date) {
  return [today, ...Array.from({ length: 6 }, (_, i) => new Date(today.getFullYear(), today.getMonth() + i + 1, 1))];
}

/**
 * Wireframe D28: from a day on, the version takes no new configuration and points to another one; the configurations
 * saved on it keep working. A dialog on a computer, a drawer on a phone.
 */
export function DeprecateVersionDialog({
  productId,
  version,
  others,
  onClose,
}: {
  productId: string;
  version: { id: string; number: number };
  /** The versions it can point to, newest first: published and not deprecated. */
  others: { id: string; number: number }[];
  onClose: () => void;
}) {
  const t = useTranslations("Versions.deprecate");
  const format = useFormatter();
  const router = useRouter();
  const id = useId();
  // The dialog itself takes the focus: the board opens on no field, and a keyboard reaches the first one with Tab.
  const popup = useRef<HTMLDivElement>(null);
  const choices = useMemo(() => days(new Date()), []);
  const [from, setFrom] = useState(() => iso(choices[2] ?? choices[0] ?? new Date()));
  const [replacedBy, setReplacedBy] = useState(others[0]?.id ?? "");
  const [notify, setNotify] = useState(true);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const day = (s: string, style: "long" | "short") => {
    const [y, m, d] = s.split("-").map(Number);
    return format.dateTime(new Date(y ?? 0, (m ?? 1) - 1, d ?? 1), {
      day: "numeric",
      month: style,
      ...(style === "long" ? { year: "numeric" } : {}),
    });
  };
  const confirm = () =>
    start(async () => {
      const r = await deprecateVersionAction(productId, { versionId: version.id, from, replacedBy, notify });
      if (!r.ok) return setFailed(true);
      onClose();
      router.refresh();
    });

  return (
    <Dialog open onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent
        ref={popup}
        initialFocus={() => popup.current}
        size="form-narrow"
        dock="sheet"
        closeLabel={t("close")}
      >
        <DialogHeader>
          <DialogMedia className="max-sm:hidden">
            <Icon name="archive" />
          </DialogMedia>
          <DialogTitle>{t("title", { number: version.number })}</DialogTitle>
        </DialogHeader>
        <DialogDescription>{t("description", { number: version.number })}</DialogDescription>
        <Field>
          <FieldLabel htmlFor={`${id}-from`}>{t("from")}</FieldLabel>
          <NativeSelect id={`${id}-from`} width="full" value={from} onChange={(e) => setFrom(e.target.value)}>
            {choices.map((d, i) => (
              <NativeSelectOption key={iso(d)} value={iso(d)}>
                {i === 0 ? t("today") : day(iso(d), "long")}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-by`}>{t("replacedBy", { number: version.number })}</FieldLabel>
          <NativeSelect id={`${id}-by`} width="full" value={replacedBy} onChange={(e) => setReplacedBy(e.target.value)}>
            {others.map((o) => (
              <NativeSelectOption key={o.id} value={o.id}>
                {t("option", { number: o.number })}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field orientation="horizontal" variant="item">
          <FieldLabel htmlFor={`${id}-notify`} variant="name">
            {t("notify", { number: version.number })}
          </FieldLabel>
          <Switch id={`${id}-notify`} checked={notify} onCheckedChange={setNotify} />
        </Field>
        {failed ? (
          <Alert variant="destructive" inset>
            <AlertDescription>{t("failed")}</AlertDescription>
          </Alert>
        ) : null}
        <DialogFooter>
          <Button variant="outline" className="max-sm:hidden" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button disabled={pending || !replacedBy} onClick={confirm}>
            {t("confirm", { day: day(from, "short") })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
