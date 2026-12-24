"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@cpq-platform/ui/components/input-otp";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";

/**
 * Board C10's email: it is how the person signs in, so a new one takes two codes, first the one sent to the address
 * they have (it is them), then the one sent to the new address (it is theirs). The first is sent before this opens.
 */
export function ChangeEmail({
  email,
  next,
  onClose,
  onDone,
}: {
  email: string;
  next: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useTranslations("Profile.changeEmail");
  const id = useId();
  const [step, setStep] = useState<"current" | "new">("current");
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);
  const [pending, start] = useTransition();

  const confirm = () =>
    start(async () => {
      const { error } =
        step === "current"
          ? await authClient.emailOtp.requestEmailChange({ newEmail: next, otp: code })
          : await authClient.emailOtp.changeEmail({ newEmail: next, otp: code });
      setCode("");
      setWrong(Boolean(error));
      if (error) return;
      if (step === "current") setStep("new");
      else onDone();
    });

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t("title")}
      description={t(step, { email: step === "current" ? email : next })}
      size="form"
      footer={
        <>
          <Button variant="outline" className="max-md:hidden" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" form={`${id}-form`} disabled={pending || code.length < 6}>
            {t(step === "current" ? "continue" : "confirm")}
          </Button>
        </>
      }
    >
      <form id={`${id}-form`} action={confirm}>
        <Field data-invalid={wrong || undefined}>
          <FieldLabel htmlFor={`${id}-code`}>{t("code")}</FieldLabel>
          <InputOTP
            key={step}
            id={`${id}-code`}
            width="full"
            maxLength={6}
            value={code}
            onValueChange={(v) => setCode(v)}
            autoComplete="one-time-code"
            inputMode="numeric"
            autoFocus
          >
            <InputOTPGroup>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <InputOTPSlot key={i} index={i} />
              ))}
            </InputOTPGroup>
          </InputOTP>
          {wrong ? <FieldError match>{t("wrong")}</FieldError> : null}
          {step === "new" && !wrong ? <FieldDescription size="hint">{t("taken")}</FieldDescription> : null}
        </Field>
      </form>
    </ResponsiveDialog>
  );
}
