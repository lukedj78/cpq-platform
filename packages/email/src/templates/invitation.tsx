import { Button, Heading, Text } from "@react-email/components";
import type { ReactNode } from "react";
import { EmailLayout } from "../layout.tsx";
import { fill, type Locale, messages, product, toward } from "../messages.ts";

export type Role = keyof (typeof messages)["it"]["invitation"]["roles"];

export type InvitationEmailProps = {
  inviter: string;
  organization: string;
  role: string;
  /** The address the invitation is tied to. */
  email: string;
  url: string;
  /** How long the invitation lasts: board P22's setting. */
  days?: number;
  locale: Locale;
  originalTo?: string | undefined;
};

/** Fills a template, with the named values in bold. */
function strong(template: string, values: Record<string, string>, bold: string[]): ReactNode[] {
  return template.split(/(\{\w+\})/).map((part) => {
    const key = part.match(/^\{(\w+)\}$/)?.[1];
    if (!key) return part;
    const value = values[key] ?? part;
    return bold.includes(key) ? (
      <strong key={part} className="font-medium text-ink">
        {value}
      </strong>
    ) : (
      value
    );
  });
}

/** Wireframe M2: who invited you, as what, what that lets you do, and the address the link is tied to. */
export function InvitationEmail({
  inviter,
  organization,
  role,
  email,
  url,
  days = 7,
  locale,
  originalTo,
}: InvitationEmailProps) {
  const t = messages[locale].invitation;
  const r = t.roles[role as Role] ?? { label: role, can: "" };
  const v = {
    inviter,
    organization,
    role: r.label,
    can: r.can,
    email,
    product,
    days: String(days),
    to: toward(locale, organization),
  };
  return (
    <EmailLayout preview={fill(t.preview, v)} lang={locale} originalTo={originalTo} footer={fill(t.footer, v)}>
      <Heading className="m-0 text-mail-title font-semibold text-ink">{fill(t.title, v)}</Heading>
      <Text className="m-0 mt-4 text-mail-body">{strong(t.body, v, ["inviter", "role"])}</Text>
      <Button href={url} className="mt-4 rounded-lg bg-primary px-5 py-3 text-mail-cta font-medium text-white">
        {t.cta}
      </Button>
      <Text className="m-0 mt-4 text-mail-note text-muted">{fill(t.bound, v)}</Text>
    </EmailLayout>
  );
}

InvitationEmail.PreviewProps = {
  inviter: "Giulia Neri",
  organization: "Aurora Tende e Pergole",
  role: "modeler",
  email: "marco@auroratende.it",
  url: "http://localhost:3000/it/invite/abc",
  locale: "it",
} satisfies InvitationEmailProps;
