export const locales = ["it", "en"] as const;
export type Locale = (typeof locales)[number];

export function toLocale(value: string | undefined): Locale {
  return locales.includes(value as Locale) ? (value as Locale) : "it";
}

/** Copy for the email templates. Keys mirror apps/web/messages/<locale>.json#Email. */
export const messages = {
  it: {
    footer: "Hai ricevuto questa email perché qualcuno ha usato il tuo indirizzo su CPQ Platform.",
    signInCode: {
      subject: "Il tuo codice di accesso: {code}",
      preview: "Codice valido 10 minuti",
      title: "Il tuo codice di accesso",
      body: "Inseriscilo nella pagina da cui hai chiesto l'accesso. Vale 10 minuti e si può usare una volta.",
      ignore: "Se non sei stato tu, ignora questa email: senza il codice nessuno può entrare.",
    },
    invitation: {
      subject: "{inviter} ti invita in {organization}",
      preview: "Accetta l'invito per entrare nello spazio di lavoro",
      title: "Sei stato invitato in {organization}",
      body: "{inviter} ti ha invitato come {role}. L'invito vale 7 giorni.",
      cta: "Accetta l'invito",
    },
  },
  en: {
    footer: "You received this email because someone used your address on CPQ Platform.",
    signInCode: {
      subject: "Your sign-in code: {code}",
      preview: "Code valid for 10 minutes",
      title: "Your sign-in code",
      body: "Enter it on the page where you asked to sign in. It is valid for 10 minutes and works once.",
      ignore: "If this wasn't you, ignore this email: nobody can sign in without the code.",
    },
    invitation: {
      subject: "{inviter} invited you to {organization}",
      preview: "Accept the invitation to join the workspace",
      title: "You've been invited to {organization}",
      body: "{inviter} invited you as {role}. The invitation is valid for 7 days.",
      cta: "Accept invitation",
    },
  },
} as const;

export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? `{${key}}`);
}
