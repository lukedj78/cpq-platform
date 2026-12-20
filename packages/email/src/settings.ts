/**
 * Board P23: who signs the platform's emails. The keys and the sending domain stay in the deployment's environment
 * (RESEND_API_KEY, EMAIL_FROM): the console sets the sender's name and address on that domain, the reply-to address
 * and the language. Empty values keep what EMAIL_FROM says.
 */
import type { Env } from "@cpq-platform/config";

/** `recipient`: the language of the page the person used (a sign-in code, an invitation). */
export const emailLanguages = ["recipient", "it", "en"] as const;
export type EmailLanguage = (typeof emailLanguages)[number];

export interface EmailSettings {
  senderName: string;
  senderAddress: string;
  replyTo: string;
  language: EmailLanguage;
}

export const emailDefaults: EmailSettings = { senderName: "", senderAddress: "", replyTo: "", language: "recipient" };

/** EMAIL_FROM read as a name and an address: "Name <address>" or a bare address. */
export function parseFrom(from: string): { name: string; address: string } {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from);
  return m ? { name: m[1] ?? "", address: (m[2] ?? "").trim() } : { name: "", address: from.trim() };
}

/** The domain Resend sends from: EMAIL_FROM's. A sender address must be on it. */
export function sendingDomain(env: Pick<Env, "EMAIL_FROM">): string {
  return parseFrom(env.EMAIL_FROM).address.split("@").pop()?.toLowerCase() ?? "";
}

/** The From header: the console's name and address over EMAIL_FROM's. */
export function senderOf(env: Pick<Env, "EMAIL_FROM">, settings: EmailSettings): string {
  const base = parseFrom(env.EMAIL_FROM);
  const name = settings.senderName || base.name;
  const address = settings.senderAddress || base.address;
  return name ? `${name.replace(/[<>"]/g, "")} <${address}>` : address;
}
