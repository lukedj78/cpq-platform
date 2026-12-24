import { Heading, Section, Text } from "@react-email/components";
import { EmailLayout } from "../layout.tsx";
import { fill, type Locale, messages } from "../messages.ts";

export type SignInCodeEmailProps = {
  code: string;
  /** What the code is for: signing in, or changing the address one signs in with (board C10). */
  purpose?: "signInCode" | "emailCode";
  locale: Locale;
  /** How long the code lasts: board P22's setting. */
  minutes?: number;
  originalTo?: string | undefined;
};

/** Wireframe M1. */
export function SignInCodeEmail({
  code,
  purpose = "signInCode",
  locale,
  minutes = 10,
  originalTo,
}: SignInCodeEmailProps) {
  const t = messages[locale];
  const words = t[purpose];
  const v = { minutes: String(minutes) };
  return (
    <EmailLayout preview={fill(words.preview, v)} lang={locale} originalTo={originalTo} footer={t.footer}>
      <Heading className="m-0 text-xl font-medium">{words.title}</Heading>
      <Text className="text-base">{fill(words.body, v)}</Text>
      <Section className="my-6 rounded-md bg-canvas py-4 text-center">
        <Text className="m-0 font-mono text-3xl tracking-widest">{code}</Text>
      </Section>
      <Text className="text-sm text-muted">{words.ignore}</Text>
    </EmailLayout>
  );
}

SignInCodeEmail.PreviewProps = { code: "482913", locale: "it" } satisfies SignInCodeEmailProps;
