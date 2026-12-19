"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Alert, AlertDescription } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldError, FieldGroup, FieldLabel, FieldSeparator } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@cpq-platform/ui/components/input-otp";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";

type Step = { kind: "email" } | { kind: "code"; email: string };

/** Only same-site paths: an open redirect would turn the sign-in page into a phishing relay. */
function safeNext(next: string | undefined) {
  return next?.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/app";
}

export function SignInForm({ next }: { next?: string }) {
  const t = useTranslations("SignIn");
  const target = safeNext(next);
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "email" });
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(formData: FormData) {
    const email = String(formData.get("email") ?? "").trim();
    setPending(true);
    setError(null);
    const { error } = await authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" });
    setPending(false);
    if (error) return setError(t("errorSend"));
    setStep({ kind: "code", email });
  }

  async function verify(email: string) {
    setPending(true);
    setError(null);
    const { error } = await authClient.signIn.emailOtp({ email, otp: code });
    setPending(false);
    if (error) return setError(t("errorCode"));
    router.replace(target);
  }

  async function withPasskey() {
    setError(null);
    const result = await authClient.signIn.passkey();
    if (result?.error) return setError(t("errorPasskey"));
    router.replace(target);
  }

  if (step.kind === "code") {
    return (
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void verify(step.email);
        }}
      >
        <p className="text-sm text-muted-foreground">{t("codeDescription", { email: step.email })}</p>
        <Field data-invalid={error ? true : undefined}>
          <FieldLabel htmlFor="otp">{t("code")}</FieldLabel>
          <InputOTP
            id="otp"
            maxLength={6}
            value={code}
            onChange={setCode}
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
        <Button type="submit" disabled={pending || code.length < 6}>
          {pending ? t("verifying") : t("verify")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setCode("");
            setError(null);
            setStep({ kind: "email" });
          }}
        >
          {t("changeEmail")}
        </Button>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <form action={sendCode}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="email">{t("email")}</FieldLabel>
            <Input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email webauthn"
              placeholder={t("emailPlaceholder")}
            />
          </Field>
          <Button type="submit" disabled={pending}>
            {pending ? t("sending") : t("sendCode")}
          </Button>
        </FieldGroup>
      </form>
      <FieldSeparator>{t("or")}</FieldSeparator>
      <Button type="button" variant="outline" onClick={() => void withPasskey()}>
        {t("passkey")}
      </Button>
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
