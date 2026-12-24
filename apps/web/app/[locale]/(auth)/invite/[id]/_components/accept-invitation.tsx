"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CodeForm } from "@/components/auth/code-form";
import { useRouter } from "@/i18n/navigation";
import { submitting } from "@/lib/form";
import { retryAfter } from "@/lib/too-many-requests";

/** B4's form: the invited address, the person's name, and a code to that address unless they are already in with it. */
export function AcceptInvitation({
  id,
  email,
  name: known,
  signedIn,
}: {
  id: string;
  email: string;
  /** The name the person already gave, or "". */
  name: string;
  signedIn: boolean;
}) {
  const t = useTranslations("Invite");
  const signIn = useTranslations("SignIn");
  const router = useRouter();
  const [name, setName] = useState(known);
  const [coded, setCoded] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** The passkey rule for the platform's operators (board P22) or any other refusal, in words. */
  const refusal = (e: { status?: number; code?: string | undefined }) =>
    e.code === "PASSKEY_REQUIRED" ? t("passkey") : retryAfter(e) ? signIn("errorTooMany") : signIn("errorSend");

  async function send() {
    setPending(true);
    setError(null);
    const { error } = await authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" });
    setPending(false);
    if (error) setError(refusal(error));
    else setCoded(true);
  }

  async function verify(otp: string) {
    setPending(true);
    setError(null);
    // The name is the account's when this code opens it; an account that is there keeps its own.
    const { data, error } = await authClient.signIn.emailOtp({ email, otp, name: name.trim() });
    if (error) {
      setPending(false);
      return setError(retryAfter(error) ? signIn("errorTooMany") : signIn("errorCode"));
    }
    await accept(data?.user.name ?? "");
  }

  async function accept(current: string) {
    setPending(true);
    setError(null);
    // Someone who signed in before with the code alone has no name yet.
    if ((!current || current === email) && name.trim()) await authClient.updateUser({ name: name.trim() });
    const { data, error } = await authClient.organization.acceptInvitation({ invitationId: id });
    if (error || !data) {
      setPending(false);
      setCoded(false);
      return setError(t("error"));
    }
    await authClient.organization.setActive({ organizationId: data.invitation.organizationId });
    router.replace("/onboarding/passkey");
    router.refresh();
  }

  if (coded)
    return (
      <CodeForm email={email} error={error} pending={pending} onVerify={(code) => void verify(code)} onResend={send} />
    );
  return (
    <form className="flex flex-col gap-4.5" onSubmit={submitting(() => void (signedIn ? accept(known) : send()))}>
      <Field>
        <FieldLabel htmlFor="email">{t("email")}</FieldLabel>
        <Input id="email" type="email" appearance="given" readOnly value={email} />
        <FieldDescription size="hint">{t(signedIn ? "bound" : "boundCode")}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="name">{t("name")}</FieldLabel>
        <Input
          id="name"
          required
          maxLength={80}
          autoComplete="name"
          readOnly={!!known}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t("accepting") : t(signedIn ? "accept" : "acceptCode")}
      </Button>
      {signedIn ? (
        <Button
          type="button"
          variant="ghost"
          disabled={pending}
          onClick={async () => {
            await authClient.organization.rejectInvitation({ invitationId: id });
            router.replace("/");
          }}
        >
          {t("reject")}
        </Button>
      ) : null}
      {error ? <FieldError>{error}</FieldError> : null}
    </form>
  );
}
