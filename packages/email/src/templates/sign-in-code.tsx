import { Heading, Section, Text } from "@react-email/components";
import { EmailLayout } from "../layout.tsx";
import { type Locale, messages } from "../messages.ts";

export type SignInCodeEmailProps = { code: string; locale: Locale; originalTo?: string | undefined };

/** Wireframe M1. */
export function SignInCodeEmail({ code, locale, originalTo }: SignInCodeEmailProps) {
  const t = messages[locale];
  return (
    <EmailLayout preview={t.signInCode.preview} lang={locale} originalTo={originalTo} footer={t.footer}>
      <Heading className="m-0 text-xl font-medium">{t.signInCode.title}</Heading>
      <Text className="text-base">{t.signInCode.body}</Text>
      <Section className="my-6 rounded-md bg-canvas py-4 text-center">
        <Text className="m-0 font-mono text-3xl tracking-widest">{code}</Text>
      </Section>
      <Text className="text-sm text-muted">{t.signInCode.ignore}</Text>
    </EmailLayout>
  );
}

SignInCodeEmail.PreviewProps = { code: "482913", locale: "it" } satisfies SignInCodeEmailProps;
