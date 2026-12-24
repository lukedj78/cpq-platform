"use client";

import { authClient } from "@cpq-platform/auth/client";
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
import { Field, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@cpq-platform/ui/components/input-otp";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { submitting } from "@/lib/form";
import { usePasskeySupport } from "@/lib/passkey-support";

/** How often the page looks at the clock, and the least time between two questions to the server. */
const TICK = 15_000;
const ASK_EVERY = 60_000;

export type SessionInfo = {
  /** When the session ends, in milliseconds. */
  expiresAt: number;
  userId: string;
  email: string;
  organizationId: string;
};

/**
 * Board Z9: the session ended while a page was open. The person confirms who they are over the page, which keeps what
 * they had not saved. Asked when the session's time is up, and when they come back to the page (it may have been
 * closed from another device).
 */
export function SessionExpired({ session }: { session: SessionInfo }) {
  const t = useTranslations("SessionExpired");
  const passkeys = usePasskeySupport();
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false);
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<"errorPasskey" | "errorSend" | "errorCode" | null>(null);
  const ends = useRef(session.expiresAt);
  const lastAsked = useRef(0);
  useEffect(() => {
    ends.current = session.expiresAt;
  }, [session.expiresAt]);

  const check = useCallback(async () => {
    if (Date.now() - lastAsked.current < ASK_EVERY) return;
    lastAsked.current = Date.now();
    const { data, error } = await authClient.getSession();
    // No answer (offline) says nothing about the session.
    if (error) return;
    if (data) ends.current = new Date(data.session.expiresAt).getTime();
    else setOpen(true);
  }, []);
  useEffect(() => {
    const clock = setInterval(() => {
      if (Date.now() >= ends.current) void check();
    }, TICK);
    const back = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => {
      clearInterval(clock);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("focus", back);
    };
  }, [check]);

  /** Signed in again: as the same person, in the organization of this page. Someone else gets their own home. */
  async function resume(userId: string | undefined) {
    if (userId !== session.userId) return window.location.assign("/app");
    const { error } = await authClient.organization.setActive({ organizationId: session.organizationId });
    if (error) return window.location.assign("/app");
    const { data } = await authClient.getSession();
    if (data) ends.current = new Date(data.session.expiresAt).getTime();
    setOpen(false);
    setAsked(false);
    setCode("");
  }

  async function run(work: () => Promise<typeof error>) {
    setPending(true);
    setError(null);
    setError(await work());
    setPending(false);
  }
  const withPasskey = () =>
    run(async () => {
      const r = await authClient.signIn.passkey();
      if (r?.error) return "errorPasskey";
      // The passkey's answer has the session; its person is asked of the server, which now knows them.
      await resume((await authClient.getSession()).data?.user.id);
      return null;
    });
  const send = () =>
    run(async () => {
      const { error } = await authClient.emailOtp.sendVerificationOtp({ email: session.email, type: "sign-in" });
      if (error) return "errorSend";
      setAsked(true);
      return null;
    });
  const verify = () =>
    run(async () => {
      const { data, error } = await authClient.signIn.emailOtp({ email: session.email, otp: code });
      if (error) return "errorCode";
      await resume(data?.user.id);
      return null;
    });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent size="notice" closeLabel={t("close")}>
        <DialogHeader>
          <DialogMedia>
            <Icon name="lock" />
          </DialogMedia>
          <DialogTitle>{t("title")}</DialogTitle>
        </DialogHeader>
        <DialogDescription>
          {asked ? (
            t("codeSent", { email: session.email })
          ) : (
            <>
              <span className="max-sm:hidden">{t("description")}</span>
              <span className="sm:hidden">{t("descriptionShort")}</span>
            </>
          )}
        </DialogDescription>
        {asked ? (
          <form className="flex flex-col gap-4" onSubmit={submitting(verify)}>
            <Field data-invalid={error ? true : undefined}>
              <FieldLabel htmlFor="session-code" className="sr-only">
                {t("codeLabel")}
              </FieldLabel>
              <InputOTP
                id="session-code"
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
              {error ? <FieldError>{t(error)}</FieldError> : null}
            </Field>
            <Button type="submit" size="lg" disabled={pending || code.length < 6}>
              {t("verify")}
            </Button>
          </form>
        ) : (
          <>
            {passkeys ? (
              <>
                <Button
                  size="lg"
                  variant="outline"
                  className="max-sm:hidden"
                  disabled={pending}
                  onClick={() => void withPasskey()}
                >
                  <Icon name="user-key" />
                  {t("passkey")}
                </Button>
                {/* On a phone the board's two answers, one under the other, the passkey first. */}
                <Button size="bar" className="sm:hidden" disabled={pending} onClick={() => void withPasskey()}>
                  {t("passkey")}
                </Button>
              </>
            ) : null}
            {error ? <FieldError>{t(error)}</FieldError> : null}
            <DialogFooter className="max-sm:hidden">
              <Button variant="outline" disabled={pending} onClick={() => void send()}>
                {t("code")}
              </Button>
            </DialogFooter>
            <Button
              size="bar"
              variant="outline"
              className="sm:hidden max-sm:-mt-1"
              disabled={pending}
              onClick={() => void send()}
            >
              {t("codeShort")}
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
