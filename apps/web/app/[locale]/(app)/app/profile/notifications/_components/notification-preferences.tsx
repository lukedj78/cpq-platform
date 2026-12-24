"use client";

import type { ChosenKind } from "@cpq-platform/services";
import { FieldDescription, FieldLabel } from "@cpq-platform/ui/components/field";
import { Switch } from "@cpq-platform/ui/components/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { setNotificationPreferenceAction } from "../../../notifications/actions";

interface Preference {
  kind: ChosenKind;
  inApp: boolean;
  email: boolean;
  /** Whether this event has an email at all yet. */
  emailed: boolean;
}

/**
 * Board C22: a row for each event, a switch for the app and one for the email, saved as they turn. On a phone each
 * event has one switch, for the app. An event with no email yet keeps its switch off and says so.
 */
export function NotificationPreferences({ initial, readOnly }: { initial: Preference[]; readOnly: boolean }) {
  const t = useTranslations("NotificationPreferences");
  const id = useId();
  const [rows, setRows] = useState(initial);
  const [failed, setFailed] = useState(false);

  const set = async (row: Preference, change: Partial<Pick<Preference, "inApp" | "email">>) => {
    const next = { ...row, ...change };
    const put = (value: Preference) => setRows((all) => all.map((r) => (r.kind === row.kind ? value : r)));
    put(next);
    setFailed(false);
    const { kind, inApp, email } = next;
    const ok = await setNotificationPreferenceAction({ kind, inApp, email }).catch(() => false);
    if (ok) return;
    put(row);
    setFailed(true);
  };

  return (
    <>
      <div className="max-md:hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("event")}</TableHead>
              <TableHead>{t("inApp")}</TableHead>
              <TableHead>{t("email")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.kind}>
                <TableCell>{t(`kind.${row.kind}`)}</TableCell>
                <TableCell>
                  <span className="-my-px flex">
                    <Switch
                      aria-label={t("inAppFor", { event: t(`kind.${row.kind}`) })}
                      checked={row.inApp}
                      disabled={readOnly}
                      onCheckedChange={(inApp) => set(row, { inApp })}
                    />
                  </span>
                </TableCell>
                <TableCell>
                  <span className="-my-px flex">
                    <Switch
                      aria-label={t("emailFor", { event: t(`kind.${row.kind}`) })}
                      checked={row.emailed && row.email}
                      disabled={readOnly || !row.emailed}
                      title={row.emailed ? undefined : t("soon")}
                      onCheckedChange={(email) => set(row, { email })}
                    />
                  </span>
                </TableCell>
              </TableRow>
            ))}
            <TableRow>
              <TableCell>{t("digest")}</TableCell>
              <TableCell>
                <span className="-my-px flex">
                  <Switch
                    aria-label={t("inAppFor", { event: t("digest") })}
                    checked={false}
                    disabled
                    title={t("soon")}
                  />
                </span>
              </TableCell>
              <TableCell>
                <span className="-my-px flex">
                  <Switch
                    aria-label={t("emailFor", { event: t("digest") })}
                    checked={false}
                    disabled
                    title={t("soon")}
                  />
                </span>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
      <div className="flex flex-col gap-3.5 md:hidden">
        {rows.map((row) => (
          <div key={row.kind} className="flex items-center justify-between py-2.5">
            <FieldLabel htmlFor={`${id}-${row.kind}`}>{t(`short.${row.kind}`)}</FieldLabel>
            <Switch
              id={`${id}-${row.kind}`}
              checked={row.inApp}
              disabled={readOnly}
              onCheckedChange={(inApp) => set(row, { inApp })}
            />
          </div>
        ))}
      </div>
      {failed ? (
        <FieldDescription tone="destructive" role="alert">
          {t("failed")}
        </FieldDescription>
      ) : null}
    </>
  );
}
