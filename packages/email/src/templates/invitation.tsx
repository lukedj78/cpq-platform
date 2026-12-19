import { Button, Heading, Text } from "@react-email/components";
import { EmailLayout } from "../layout.tsx";
import { fill, type Locale, messages } from "../messages.ts";

export type InvitationEmailProps = {
  inviter: string;
  organization: string;
  role: string;
  url: string;
  locale: Locale;
  originalTo?: string | undefined;
};

/** Wireframe M2. */
export function InvitationEmail({ inviter, organization, role, url, locale, originalTo }: InvitationEmailProps) {
  const t = messages[locale].invitation;
  const v = { inviter, organization, role };
  return (
    <EmailLayout preview={t.preview} lang={locale} originalTo={originalTo} footer={messages[locale].footer}>
      <Heading className="m-0 text-xl font-medium">{fill(t.title, v)}</Heading>
      <Text className="text-base">{fill(t.body, v)}</Text>
      <Button href={url} className="rounded-sm bg-primary px-4 py-2 text-sm font-medium text-white">
        {t.cta}
      </Button>
    </EmailLayout>
  );
}

InvitationEmail.PreviewProps = {
  inviter: "Luca D.",
  organization: "Aurora Tende e Pergole",
  role: "tecnico",
  url: "http://localhost:3000/it/invito/abc",
  locale: "it",
} satisfies InvitationEmailProps;
