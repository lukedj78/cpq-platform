"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@cpq-platform/ui/components/input-otp";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AuthHeading } from "./auth-heading";

/** Board B3: the 6-digit code sent to an address, when signing in and when accepting an invitation (board B4). */
export function CodeForm({
  email,
  error,
  pending,
  onVerify,
  onResend,
  onBack,
}: {
  email: string;
  /** What to say under the code, or null. */
  error: string | null;
  pending: boolean;
  onVerify: (code: string) => void;
  onResend: () => Promise<void>;
  /** Goes back to choose another address, where that is possible. */
  onBack?: () => void;
}) {
  const t = useTranslations("SignIn");
  const [code, setCode] = useState("");
  const [resent, setResent] = useState(false);
  return (
    <form
      className="flex flex-col gap-4.5"
      onSubmit={(e) => {
        e.preventDefault();
        onVerify(code);
      }}
    >
      <AuthHeading title={t("codeTitle")} description={t("codeDescription", { email })} />
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor="otp" className="sr-only">
          {t("code")}
        </FieldLabel>
        <InputOTP
          id="otp"
          width="full"
          maxLength={6}
          value={code}
          onValueChange={(value) => setCode(value)}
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
        {error ? <FieldError>{error}</FieldError> : null}
      </Field>
      <Button type="submit" size="lg" disabled={pending || code.length < 6}>
        {pending ? t("verifying") : t("verify")}
      </Button>
      <p className="flex flex-wrap items-center gap-x-1 text-muted-foreground text-sm">
        {resent ? t("resent") : t("noCode")}{" "}
        <Button
          type="button"
          variant="link"
          disabled={pending}
          onClick={async () => {
            setCode("");
            await onResend();
            setResent(true);
          }}
        >
          {t("resend")}
        </Button>
        {onBack ? (
          <>
            {" · "}
            <Button type="button" variant="link" onClick={onBack}>
              {t("changeEmail")}
            </Button>
          </>
        ) : null}
      </p>
    </form>
  );
}
