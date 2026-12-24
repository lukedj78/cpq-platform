import { Button, Heading, Text } from "@react-email/components";
import { EmailLayout } from "../layout.tsx";
import { fill, type Locale, messages } from "../messages.ts";

export type RecoverAccessEmailProps = {
  url: string;
  locale: Locale;
  /** How long the link lasts: board P22's setting for codes. */
  minutes?: number;
  originalTo?: string | undefined;
};

/** Board B9: the link back in for who lost their passkey, drawn as M2's. */
export function RecoverAccessEmail({ url, locale, minutes = 10, originalTo }: RecoverAccessEmailProps) {
  const t = messages[locale];
  const words = t.recoverAccess;
  const v = { minutes: String(minutes) };
  return (
    <EmailLayout preview={fill(words.preview, v)} lang={locale} originalTo={originalTo} footer={t.footer}>
      <Heading className="m-0 text-mail-title font-semibold text-ink">{words.title}</Heading>
      <Text className="m-0 mt-4 text-mail-body">{fill(words.body, v)}</Text>
      <Button href={url} className="mt-4 rounded-lg bg-primary px-5 py-3 text-mail-cta font-medium text-white">
        {words.cta}
      </Button>
      <Text className="m-0 mt-4 text-mail-note text-muted">{words.ignore}</Text>
    </EmailLayout>
  );
}

RecoverAccessEmail.PreviewProps = {
  url: "http://localhost:3000/it/sign-in/recover/open#abc",
  locale: "it",
} satisfies RecoverAccessEmailProps;
