export const locales = ["it", "en"] as const;
export type Locale = (typeof locales)[number];

export function toLocale(value: string | undefined): Locale {
  return locales.includes(value as Locale) ? (value as Locale) : "it";
}

/** Copy for the email templates. Keys mirror apps/web/messages/<locale>.json#Email. */
/** The product's name as emails sign it (the boards' [Nome prodotto]). */
export const product = "CPQ Platform";

export const messages = {
  it: {
    footer: "Hai ricevuto questa email perché qualcuno ha usato il tuo indirizzo su CPQ Platform.",
    signInCode: {
      subject: "Il tuo codice di accesso: {code}",
      preview: "Codice valido {minutes} minuti",
      title: "Il tuo codice di accesso",
      body: "Inseriscilo nella pagina da cui hai chiesto l'accesso. Vale {minutes} minuti e si può usare una volta.",
      ignore: "Se non sei stato tu, ignora questa email: senza il codice nessuno può entrare.",
    },
    emailCode: {
      subject: "Codice per cambiare email: {code}",
      preview: "Codice valido {minutes} minuti",
      title: "Conferma il cambio di email",
      body: "Inseriscilo nella pagina del tuo profilo. Vale {minutes} minuti e si può usare una volta.",
      ignore: "Se non sei stato tu, non dare il codice a nessuno: senza, l’email dell’account non cambia.",
    },
    recoverAccess: {
      subject: "Il link per rientrare",
      preview: "Link valido {minutes} minuti",
      title: "Rientra nel tuo account",
      body: "Apri il link per entrare e creare una nuova passkey. Vale {minutes} minuti e si può usare una volta.",
      cta: "Rientra",
      ignore: "Se non l’hai chiesto tu, ignora questa email: nessuno entra senza il link.",
    },
    invitation: {
      subject: "{inviter} ti ha invitato in {organization}",
      preview: "Entra come {role}.",
      title: "Unisciti {to} {organization}",
      body: "{inviter} ti ha invitato come {role}: {can}",
      cta: "Accetta l’invito",
      bound: "L’invito vale {days} giorni ed è legato a {email}.",
      footer: "{organization} usa {product}. Ricevi questa email perché sei stato invitato nell’organizzazione.",
      roles: {
        owner: { label: "Owner", can: "avrai accesso a tutto, compresi membri e fatturazione." },
        admin: { label: "Amministratore", can: "potrai gestire membri, catalogo e preventivi." },
        modeler: { label: "Modellatore", can: "potrai costruire e modificare i prodotti nel configuratore." },
        sales: { label: "Venditore", can: "potrai configurare i prodotti pubblicati e preparare preventivi." },
      },
    },
    quote: {
      subject: "Preventivo {code} · {productName}",
      preview: "{organization} ti manda il preventivo {code}.",
      title: "Il tuo preventivo",
      body: "Gentile {customer}, ecco il preventivo per {productName} che abbiamo configurato insieme.",
      bodyUnnamed: "Buongiorno, ecco il preventivo per {productName} che abbiamo configurato insieme.",
      code: "Preventivo",
      positions: "Posizioni",
      net: "Totale, IVA esclusa",
      validUntil: "Valido fino al",
      attached: "In allegato il PDF del preventivo. Configurazione v{version} · {sha}.",
      footer: "{organization} usa {product}. Ricevi questa email perché {organization} ti ha mandato un preventivo.",
    },
    siteRequest: {
      subject: "Nuova richiesta dal sito: {productName}",
      preview: "Da {customer}.",
      title: "Nuova richiesta di preventivo",
      body: "Una persona ha configurato {productName} sul sito e chiede un preventivo.",
      customer: "Cliente",
      product: "Prodotto",
      code: "Codice configurazione",
      estimate: "Stima indicativa",
      cta: "Apri la richiesta",
      attached: "In allegato la configurazione in PDF e in CSV, da importare nel gestionale.",
      footer: "{organization} usa {product}. Ricevi questa email perché fai parte dell’organizzazione.",
    },
    publicSite: {
      demo: { subject: "Richiesta di demo: {company}", title: "Richiesta di demo" },
      contact: { subject: "Messaggio dal sito: {company}", title: "Messaggio dal sito" },
      preview: "Dal sito pubblico.",
      reply: "Rispondi a questa email per scrivere direttamente alla persona.",
      footer: "Ricevi questa email perché il tuo indirizzo è quello di assistenza di {product}.",
    },
    siteRequestReceived: {
      subject: "Abbiamo ricevuto la tua richiesta",
      preview: "{organization} ti ricontatta a breve.",
      title: "Grazie, {firstName}",
      titleNoName: "Grazie",
      body: "{organization} ha ricevuto la tua richiesta per {productName}. Un consulente ti ricontatta a breve.",
      code: "La tua configurazione",
      product: "Prodotto",
      cta: "Riapri la configurazione",
      note: "Con il codice puoi riprendere la configurazione quando vuoi.",
      footer: "{organization} usa {product}. Ricevi questa email perché hai chiesto un preventivo a {organization}.",
    },
    test: {
      subject: "Email di prova da {product}",
      preview: "L’invio delle email funziona",
      title: "L’invio funziona",
      body: "Se leggi questa email, mittente, dominio e chiave di Resend sono a posto. L’ha chiesta {operator} dalla console.",
    },
  },
  en: {
    footer: "You received this email because someone used your address on CPQ Platform.",
    signInCode: {
      subject: "Your sign-in code: {code}",
      preview: "Code valid for {minutes} minutes",
      title: "Your sign-in code",
      body: "Enter it on the page where you asked to sign in. It is valid for {minutes} minutes and works once.",
      ignore: "If this wasn't you, ignore this email: nobody can sign in without the code.",
    },
    emailCode: {
      subject: "Code to change your email: {code}",
      preview: "Code valid for {minutes} minutes",
      title: "Confirm your new email",
      body: "Enter it on your profile page. It is valid for {minutes} minutes and works once.",
      ignore: "If this wasn't you, share the code with nobody: without it the account's email does not change.",
    },
    recoverAccess: {
      subject: "Your link to get back in",
      preview: "Link valid for {minutes} minutes",
      title: "Get back into your account",
      body: "Open the link to sign in and create a new passkey. It is valid for {minutes} minutes and works once.",
      cta: "Get back in",
      ignore: "If you didn't ask for this, ignore this email: nobody gets in without the link.",
    },
    invitation: {
      subject: "{inviter} invited you to {organization}",
      preview: "Join as {role}.",
      title: "Join {organization}",
      body: "{inviter} invited you as {role}: {can}",
      cta: "Accept the invitation",
      bound: "The invitation is valid for {days} days and is tied to {email}.",
      footer: "{organization} uses {product}. You received this email because you were invited to the organization.",
      roles: {
        owner: { label: "Owner", can: "you will have access to everything, members and billing included." },
        admin: { label: "Admin", can: "you will manage members, catalogue and quotes." },
        modeler: { label: "Modeler", can: "you will build and edit the products in the configurator." },
        sales: { label: "Sales", can: "you will configure published products and prepare quotes." },
      },
    },
    quote: {
      subject: "Quote {code} · {productName}",
      preview: "{organization} sent you quote {code}.",
      title: "Your quote",
      body: "Dear {customer}, here is the quote for the {productName} we configured together.",
      bodyUnnamed: "Hello, here is the quote for the {productName} we configured together.",
      code: "Quote",
      positions: "Items",
      net: "Total, excluding VAT",
      validUntil: "Valid until",
      attached: "The quote PDF is attached. Configuration v{version} · {sha}.",
      footer: "{organization} uses {product}. You received this email because {organization} sent you a quote.",
    },
    siteRequest: {
      subject: "New request from the website: {productName}",
      preview: "From {customer}.",
      title: "New quote request",
      body: "Someone configured {productName} on the website and asks for a quote.",
      customer: "Customer",
      product: "Product",
      code: "Configuration code",
      estimate: "Indicative estimate",
      cta: "Open the request",
      attached: "The configuration is attached as PDF and as CSV, to import into your management system.",
      footer: "{organization} uses {product}. You received this email because you are a member of the organization.",
    },
    publicSite: {
      demo: { subject: "Demo request: {company}", title: "Demo request" },
      contact: { subject: "Message from the website: {company}", title: "Message from the website" },
      preview: "From the public website.",
      reply: "Reply to this email to write straight to the person.",
      footer: "You received this email because yours is the support address of {product}.",
    },
    siteRequestReceived: {
      subject: "We have received your request",
      preview: "{organization} will be in touch soon.",
      title: "Thank you, {firstName}",
      titleNoName: "Thank you",
      body: "{organization} has received your request for {productName}. A consultant will be in touch soon.",
      code: "Your configuration",
      product: "Product",
      cta: "Open the configuration again",
      note: "With the code you can pick the configuration up again whenever you like.",
      footer: "{organization} uses {product}. You received this email because you asked {organization} for a quote.",
    },
    test: {
      subject: "Test email from {product}",
      preview: "Sending emails works",
      title: "Sending works",
      body: "If you read this email, the sender, the domain and the Resend key are fine. {operator} asked for it from the console.",
    },
  },
} as const;

export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? `{${key}}`);
}

/** Italian puts "ad" before a word starting with "a" (ad Aurora), "a" otherwise; English needs nothing. */
export function toward(locale: Locale, name: string): string {
  return locale === "it" ? (/^a/i.test(name) ? "ad" : "a") : "";
}
