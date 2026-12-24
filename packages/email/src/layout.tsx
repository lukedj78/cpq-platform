import { Body, Container, Head, Html, Link, Preview, Section, Tailwind, Text } from "@react-email/components";
import type { ReactNode } from "react";
import { product } from "./messages.ts";

/** Tokens from .workflow/DESIGN.md, inlined by React Email's Tailwind. */
export const emailTailwind = {
  theme: {
    extend: {
      colors: {
        primary: "#533AFD",
        ink: "#0B1D33",
        "ink-soft": "#253B53",
        muted: "#5B6B7F",
        border: "#E3E8EF",
        "border-subtle": "#EEF2F7",
        canvas: "#F8FAFD",
        sunken: "#EEF2F7",
        warning: "#A15C00",
        "warning-subtle": "#FFF3DC",
      },
      fontFamily: { sans: ["Geist", "Helvetica", "Arial", "sans-serif"], mono: ["Geist Mono", "Menlo", "monospace"] },
      // DESIGN.md email typography (boards M1–M22): the mail is read at 15px on 1.6, not the app's 14px.
      fontSize: {
        "mail-title": ["22px", { lineHeight: "1.3", letterSpacing: "-0.02em" }],
        "mail-body": ["15px", { lineHeight: "1.6" }],
        "mail-cta": ["15px", { lineHeight: "24px" }],
        "mail-fact": ["14px", { lineHeight: "1.6" }],
        "mail-note": ["13px", { lineHeight: "1.6" }],
        "mail-footer": ["12px", { lineHeight: "1.6" }],
        "mail-brand": ["14px", { lineHeight: "26px" }],
        "mail-mark": ["11px", { lineHeight: "26px" }],
        "mail-dev": ["11px", { lineHeight: "16px" }],
      },
      spacing: { "mail-gutter": "15px", "mail-footer": "18px", "mail-mark": "26px", fact: "9px" },
      maxWidth: { mail: "562px" },
    },
  },
};

export type EmailLayoutProps = {
  preview: string;
  lang: string;
  /** Set outside production: the address the email was meant for (ADR 0014). */
  originalTo?: string | undefined;
  footer: string;
  /** After the footer's words: where the person chooses which emails arrive. */
  footerLink?: { label: string; url: string };
  children: ReactNode;
};

/**
 * Wireframes M1–M22: a 560px card on the sunken canvas, the product's mark on top, the message, and a footer
 * strip that says why the email arrived.
 */
export function EmailLayout({ preview, lang, originalTo, footer, footerLink, children }: EmailLayoutProps) {
  return (
    <Tailwind config={emailTailwind}>
      <Html lang={lang}>
        <Head>
          {/* Phones (M boards, 390 wide): a 16px margin. Mail clients that read <style> apply it; inline styles win elsewhere. */}
          <style>
            {"@media (max-width:600px){.mail-card{margin-top:16px!important;margin-bottom:16px!important}}"}
          </style>
        </Head>
        <Preview>{preview}</Preview>
        <Body className="m-0 bg-sunken px-mail-gutter font-sans text-ink">
          {originalTo ? (
            <Section className="bg-warning-subtle">
              <Text className="m-0 px-3.5 py-2 font-mono text-mail-dev text-warning">{`dev → ${originalTo}`}</Text>
            </Section>
          ) : null}
          <Container className="mail-card mx-auto my-6 w-full max-w-mail overflow-hidden rounded-xl border border-solid border-border bg-white">
            <Section className="border-0 border-b border-solid border-border-subtle px-7 py-5">
              <Text className="m-0 text-mail-brand font-semibold text-ink">
                <span className="mr-2.5 inline-block h-mail-mark w-mail-mark rounded-md bg-ink text-center align-top font-mono text-mail-mark font-normal text-white">
                  CP
                </span>
                {product}
              </Text>
            </Section>
            <Section className="p-7 text-mail-body text-ink-soft">{children}</Section>
            <Section className="border-0 border-t border-solid border-border-subtle bg-canvas px-7 py-mail-footer">
              <Text className="m-0 text-mail-footer text-muted">
                {footer}
                {footerLink ? (
                  <>
                    {" "}
                    <Link href={footerLink.url} className="text-muted underline">
                      {footerLink.label}
                    </Link>
                  </>
                ) : null}
              </Text>
            </Section>
          </Container>
        </Body>
      </Html>
    </Tailwind>
  );
}
