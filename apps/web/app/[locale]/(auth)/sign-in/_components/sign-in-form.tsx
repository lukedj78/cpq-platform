"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldError, FieldLabel, FieldSeparator } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@cpq-platform/ui/components/input-otp";
import { FingerPrintIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";
import { AuthHeading } from "@/components/auth/auth-heading";
import { useRouter } from "@/i18n/navigation";

type Step = { kind: "email" } | { kind: "code"; email: string };

/** Only same-site paths: an open redirect would turn the sign-in page into a phishing relay. */
function safeNext(next: string | undefined) {
  return next?.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/app";
}

const noSubscribe = () => () => {};
/** Z11: a browser without WebAuthn (very old, some private modes) gets the code only. The server assumes support. */
function usePasskeySupport() {
  return useSyncExternalStore(
    noSubscribe,
    () => typeof window.PublicKeyCredential === "function",
    () => true,
  );
}

/** B1 then B3: passkey first, or a 6-digit code by email. Z11 when the browser has no passkeys. */
export function SignInForm({ next }: { next?: string }) {
  const t = useTranslations("SignIn");
  const target = safeNext(next);
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "email" });
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<"send" | "code" | "passkey" | null>(null);
  const [resent, setResent] = useState(false);
  const passkeys = usePasskeySupport();

  async function send(email: string) {
    setPending(true);
    setError(null);
    const { error } = await authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" });
    setPending(false);
    if (error) return setError("send");
    setStep({ kind: "code", email });
  }

  async function verify(email: string) {
    setPending(true);
    setError(null);
    const { data, error } = await authClient.signIn.emailOtp({ email, otp: code });
    setPending(false);
    if (error) return setError("code");
    land(data);
  }

  async function withPasskey() {
    setError(null);
    const result = await authClient.signIn.passkey();
    if (result?.error) return setError("passkey");
    land(result?.data);
  }

  /** B15: signing in for an agent (OAuth) goes on to the agent's authorization, otherwise into the app. */
  function land(data: unknown) {
    const oauth = data as { redirect?: boolean; url?: string } | null | undefined;
    if (oauth?.redirect && oauth.url) window.location.assign(oauth.url);
    else router.replace(target);
  }

  if (step.kind === "code") {
    return (
      <form
        className="flex flex-col gap-4.5"
        onSubmit={(e) => {
          e.preventDefault();
          void verify(step.email);
        }}
      >
        <AuthHeading title={t("codeTitle")} description={t("codeDescription", { email: step.email })} />
        <Field data-invalid={error === "code" ? true : undefined}>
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
          {error === "code" ? <FieldError>{t("errorCode")}</FieldError> : null}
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
              await send(step.email);
              setResent(true);
            }}
          >
            {t("resend")}
          </Button>
          {" · "}
          <Button
            type="button"
            variant="link"
            onClick={() => {
              setCode("");
              setError(null);
              setStep({ kind: "email" });
            }}
          >
            {t("changeEmail")}
          </Button>
        </p>
      </form>
    );
  }

  return (
    <>
      {passkeys ? (
        <AuthHeading title={t("title")} description={t("description")} />
      ) : (
        <>
          <AuthHeading title={t("noPasskeyTitle")} description={t("noPasskeyDescription")} />
          <Alert appearance="accent">
            <Icon name="info" />
            <AlertTitle>{t("noPasskeyWhyTitle")}</AlertTitle>
            <AlertDescription>{t("noPasskeyWhy")}</AlertDescription>
          </Alert>
        </>
      )}
      {error === "passkey" ? (
        <Alert variant="destructive">
          <AlertTitle>{t("errorPasskeyTitle")}</AlertTitle>
          <AlertDescription>{t("errorPasskey")}</AlertDescription>
        </Alert>
      ) : null}
      {passkeys ? (
        <>
          <Button type="button" variant="outline" size="lg" onClick={() => void withPasskey()}>
            <HugeiconsIcon icon={FingerPrintIcon} strokeWidth={2} data-icon="inline-start" />
            {t("passkey")}
          </Button>
          <FieldSeparator>{t("or")}</FieldSeparator>
        </>
      ) : null}
      <form className="flex flex-col gap-4.5" action={(formData) => send(String(formData.get("email") ?? "").trim())}>
        <Field data-invalid={error === "send" ? true : undefined}>
          <FieldLabel htmlFor="email">{t("email")}</FieldLabel>
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email webauthn"
            placeholder={t("emailPlaceholder")}
          />
          {error === "send" ? <FieldError>{t("errorSend")}</FieldError> : null}
        </Field>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? t("sending") : t("sendCode")}
        </Button>
      </form>
      {/* The code opens a new account as well: "Sign up" only brings the email field forward. */}
      {passkeys ? (
        <p className="text-center text-muted-foreground">
          {t("noAccount")}{" "}
          <Button type="button" variant="link" onClick={() => document.getElementById("email")?.focus()}>
            {t("signUp")}
          </Button>
        </p>
      ) : null}
    </>
  );
}
