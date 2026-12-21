import { Heading, Text } from "@react-email/components";
import { EmailLayout } from "../layout.tsx";
import { fill, type Locale, messages, product } from "../messages.ts";

export type TestEmailProps = { operator: string; locale: Locale; originalTo?: string | undefined };

/** Board P23's "Invia un’email di prova": proof that sender, domain and key work. */
export function TestEmail({ operator, locale, originalTo }: TestEmailProps) {
  const t = messages[locale];
  const v = { operator, product };
  return (
    <EmailLayout preview={t.test.preview} lang={locale} originalTo={originalTo} footer={t.footer}>
      <Heading className="m-0 text-xl font-medium">{t.test.title}</Heading>
      <Text className="text-base">{fill(t.test.body, v)}</Text>
    </EmailLayout>
  );
}

TestEmail.PreviewProps = { operator: "Luca D.", locale: "it" } satisfies TestEmailProps;
