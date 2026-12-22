import { type Env, isProductionDeployment } from "@cpq-platform/config";
import type { ReactElement } from "react";
import { Resend } from "resend";

export type Outgoing = {
  to: string;
  subject: string;
  tag: string;
  /** In place of EMAIL_FROM: board P23's sender (see senderOf). */
  from?: string | undefined;
  /** Board P23's reply-to address. */
  replyTo?: string | undefined;
  /** Copies (G15's Cc): sent only from production; elsewhere the redirect takes the one email. */
  cc?: string[] | undefined;
  /** Files sent with it: a quote's PDF (M3). */
  attachments?: { filename: string; content: Buffer }[] | undefined;
};

/**
 * Where an email really goes. Outside the production deployment every email goes to
 * EMAIL_DEV_REDIRECT_TO (ADR 0014); without it, sending outside production is refused,
 * so a test can never write to a real customer.
 */
export function resolveRecipient(env: Env, to: string): { to: string; originalTo?: string } {
  if (isProductionDeployment(env)) return { to };
  if (!env.EMAIL_DEV_REDIRECT_TO) {
    throw new Error("EMAIL_DEV_REDIRECT_TO is not set: outside production every email must be redirected");
  }
  return { to: env.EMAIL_DEV_REDIRECT_TO, originalTo: to };
}

export type SendResult = { ok: true; id: string } | { ok: false; error: string };

export async function sendEmail(
  env: Env,
  mail: Outgoing,
  render: (originalTo: string | undefined) => ReactElement,
): Promise<SendResult> {
  if (!env.RESEND_API_KEY) return { ok: false, error: "RESEND_API_KEY is not set" };
  const target = resolveRecipient(env, mail.to);
  const prod = isProductionDeployment(env);
  const resend = new Resend(env.RESEND_API_KEY);
  try {
    const result = await resend.emails.send({
      from: mail.from || env.EMAIL_FROM,
      ...(mail.replyTo ? { replyTo: mail.replyTo } : {}),
      ...(prod && mail.cc?.length ? { cc: mail.cc } : {}),
      ...(mail.attachments?.length ? { attachments: mail.attachments } : {}),
      to: [target.to],
      subject: prod ? mail.subject : `[${env.VERCEL_ENV ?? env.NODE_ENV}] ${mail.subject}`,
      react: render(target.originalTo),
      tags: [{ name: "template", value: mail.tag }],
    });
    if (result.error) return { ok: false, error: result.error.message };
    const id = result.data?.id ?? "";
    // Proof that the provider took it: template and Resend id only, never the address.
    console.info(`[email] ${mail.tag} accepted by Resend: ${id}`);
    return { ok: true, id };
  } catch (e) {
    // Never echo the address or the content: the code is a credential.
    return { ok: false, error: e instanceof Error ? e.name : "unknown error" };
  }
}
