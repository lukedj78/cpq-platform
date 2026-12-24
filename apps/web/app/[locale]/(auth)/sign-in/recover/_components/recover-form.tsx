"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AuthHeading } from "@/components/auth/auth-heading";
import { useRouter } from "@/i18n/navigation";
import { retryAfter } from "@/lib/too-many-requests";

/** B9's form, then where to look. It never says whether the address has an account. */
export function RecoverForm() {
  const t = useTranslations("Recover");
  const signIn = useTranslations("SignIn");
  const router = useRouter();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<"error" | "operator" | null>(null);

  async function send(formData: FormData) {
    const email = String(formData.get("email") ?? "").trim();
    setPending(true);
    setError(null);
    const { error } = await authClient.signIn.magicLink({ email });
    setPending(false);
    const wait = retryAfter(error);
    if (wait) return router.push({ pathname: "/rate-limited", query: { wait } });
    if (error) return setError(error.code === "PASSKEY_REQUIRED" ? "operator" : "error");
    setSentTo(email);
  }

  if (sentTo)
    return (
      <>
        <AuthHeading title={t("sentTitle")} description={t("sent", { email: sentTo })} />
        <Button type="button" variant="outline" size="lg" onClick={() => setSentTo(null)}>
          {t("otherEmail")}
        </Button>
      </>
    );
  return (
    <>
      <AuthHeading title={t("title")} description={t("description")} />
      <form className="flex flex-col gap-4.5" action={send}>
        <Field data-invalid={error ? true : undefined}>
          <FieldLabel htmlFor="email">{signIn("email")}</FieldLabel>
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder={signIn("emailPlaceholder")}
          />
          {error ? <FieldError>{t(error)}</FieldError> : null}
        </Field>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? t("sending") : t("send")}
        </Button>
      </form>
      <Alert variant="neutral" appearance="soft">
        <Icon name="info" />
        <AlertTitle>{t("noEmailTitle")}</AlertTitle>
        <AlertDescription>{t("noEmail")}</AlertDescription>
      </Alert>
    </>
  );
}
