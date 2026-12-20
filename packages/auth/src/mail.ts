/**
 * Board P23: the platform's email settings as auth sends with them (sign-in codes, invitations). Saved by the console
 * through the services; the sending itself is @cpq-platform/email's. Empty values keep what EMAIL_FROM says.
 */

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
