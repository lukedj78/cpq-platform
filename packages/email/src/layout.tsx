import { Body, Container, Head, Html, Preview, Section, Tailwind, Text } from "@react-email/components";
import type { ReactNode } from "react";

/** Tokens from .workflow/DESIGN.md, inlined by React Email's Tailwind. */
export const emailTailwind = {
  theme: {
    extend: {
      colors: {
        primary: "#533AFD",
        ink: "#0B1D33",
        muted: "#5B6B7F",
        border: "#E3E8EF",
        canvas: "#F8FAFD",
        warning: "#A15C00",
        "warning-subtle": "#FFF3DC",
      },
      fontFamily: { sans: ["Geist", "Helvetica", "Arial", "sans-serif"], mono: ["Geist Mono", "Menlo", "monospace"] },
    },
  },
};

export type EmailLayoutProps = {
  preview: string;
  lang: string;
  /** Set outside production: the address the email was meant for (ADR 0014). */
  originalTo?: string | undefined;
  footer: string;
  children: ReactNode;
};

export function EmailLayout({ preview, lang, originalTo, footer, children }: EmailLayoutProps) {
  return (
    <Html lang={lang}>
      <Head />
      <Preview>{preview}</Preview>
      <Tailwind config={emailTailwind}>
        <Body className="bg-canvas font-sans text-ink">
          <Container className="mx-auto my-8 max-w-[520px]">
            {originalTo ? (
              <Section className="mb-4 rounded-md bg-warning-subtle px-4 py-2">
                <Text className="m-0 font-mono text-xs text-warning">{`dev → ${originalTo}`}</Text>
              </Section>
            ) : null}
            <Section className="rounded-lg border border-solid border-border bg-white px-8 py-6">{children}</Section>
            <Text className="mt-4 text-center text-xs text-muted">{footer}</Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
