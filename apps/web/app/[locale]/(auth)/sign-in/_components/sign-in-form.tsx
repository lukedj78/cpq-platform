"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldError, FieldLabel, FieldSeparator } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { FingerPrintIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AuthHeading } from "@/components/auth/auth-heading";
import { CodeForm } from "@/components/auth/code-form";
import { Link, useRouter } from "@/i18n/navigation";
import { usePasskeySupport } from "@/lib/passkey-support";
import { safeNext } from "@/lib/safe-next";
import { retryAfter } from "@/lib/too-many-requests";

type Step = { kind: "email" } | { kind: "code"; email: string };

/** B1 then B3: passkey first, or a 6-digit code by email. Z11 when the browser has no passkeys. */
export function SignInForm({ next }: { next?: string }) {
  const t = useTranslations("SignIn");
  const target = safeNext(next);
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "email" });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<"send" | "code" | "tooMany" | "passkey" | null>(null);
  const passkeys = usePasskeySupport();

  async function send(email: string) {
    setPending(true);
    setError(null);
    const { error } = await authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" });
    setPending(false);
    if (tooMany(error)) return;
    if (error) return setError("send");
    setStep({ kind: "code", email });
  }

  async function verify(email: string, code: string) {
    setPending(true);
    setError(null);
    const { data, error } = await authClient.signIn.emailOtp({ email, otp: code });
    setPending(false);
    if (retryAfter(error)) return setError("tooMany");
    if (error) return setError("code");
    land(data);
  }

  async function withPasskey() {
    setError(null);
    const result = await authClient.signIn.passkey();
    if (tooMany(result?.error)) return;
    if (result?.error) return setError("passkey");
    land(result?.data);
  }

  /** Z8: too many requests from here. With a code already asked for, the page stays and says so instead. */
  function tooMany(error: unknown) {
    const wait = retryAfter(error);
    if (wait) router.push({ pathname: "/rate-limited", query: { wait } });
    return Boolean(wait);
  }

  /** B15: signing in for an agent (OAuth) goes on to the agent's authorization, otherwise into the app. */
  function land(data: unknown) {
    const oauth = data as { redirect?: boolean; url?: string } | null | undefined;
    if (oauth?.redirect && oauth.url) window.location.assign(oauth.url);
    else router.replace(target);
  }

  if (step.kind === "code")
    return (
      <CodeForm
        email={step.email}
        error={error === "code" ? t("errorCode") : error === "tooMany" ? t("errorTooMany") : null}
        pending={pending}
        onVerify={(code) => void verify(step.email, code)}
        onResend={() => send(step.email)}
        onBack={() => {
          setError(null);
          setStep({ kind: "email" });
        }}
      />
    );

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
          <AlertDescription>
            {t.rich("errorPasskey", {
              recover: (words) => (
                <Link href="/sign-in/recover" className="underline">
                  {words}
                </Link>
              ),
            })}
          </AlertDescription>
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
