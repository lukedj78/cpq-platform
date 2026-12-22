import { readEnv } from "@cpq-platform/config";
import { render } from "@react-email/components";
import { describe, expect, it } from "vitest";
import { resolveRecipient } from "../src/send.ts";
import { InvitationEmail } from "../src/templates/invitation.tsx";
import { QuoteEmail } from "../src/templates/quote.tsx";
import { SignInCodeEmail } from "../src/templates/sign-in-code.tsx";

const dev = "dev-inbox@example.test";

describe("dev redirect (ADR 0014)", () => {
  it("sends every email to the dev address outside production", () => {
    const env = readEnv({ NODE_ENV: "development", EMAIL_DEV_REDIRECT_TO: dev });
    expect(resolveRecipient(env, "cliente@example.com")).toEqual({ to: dev, originalTo: "cliente@example.com" });
  });

  it("redirects Vercel previews too, although they run with NODE_ENV=production", () => {
    const env = readEnv({ NODE_ENV: "production", VERCEL_ENV: "preview", EMAIL_DEV_REDIRECT_TO: dev });
    expect(resolveRecipient(env, "cliente@example.com").to).toBe(dev);
  });

  it("refuses to send outside production without a redirect address", () => {
    const env = readEnv({ NODE_ENV: "development" });
    expect(() => resolveRecipient(env, "cliente@example.com")).toThrow(/EMAIL_DEV_REDIRECT_TO/);
  });

  it("delivers to the real recipient only in the production deployment", () => {
    const env = readEnv({ NODE_ENV: "production", VERCEL_ENV: "production", EMAIL_DEV_REDIRECT_TO: dev });
    expect(resolveRecipient(env, "cliente@example.com")).toEqual({ to: "cliente@example.com" });
  });
});

describe("sign-in code email", () => {
  it("renders the code and the original recipient banner", async () => {
    const html = await render(<SignInCodeEmail code="482913" locale="it" originalTo="cliente@example.com" />);
    expect(html).toContain("482913");
    expect(html).toContain("dev → cliente@example.com");
    expect(html).toContain('lang="it"');
  });

  it("has a plain-text version", async () => {
    const text = await render(<SignInCodeEmail code="482913" locale="en" />, { plainText: true });
    expect(text.toLowerCase()).toContain("your sign-in code");
    expect(text).not.toContain("<");
  });
});

describe("invitation email", () => {
  it("names the role in the reader's language, what it allows, and the address the link is tied to", async () => {
    const html = await render(
      <InvitationEmail
        {...{ inviter: "Giulia Neri", organization: "Aurora Tende e Pergole", role: "modeler" }}
        email="marco@auroratende.it"
        url="https://app.example.test/it/invite/abc"
        locale="it"
      />,
    );
    expect(html).toContain("Unisciti ad Aurora Tende e Pergole");
    expect(html).toContain("Modellatore");
    expect(html).not.toContain("modeler");
    expect(html).toContain("marco@auroratende.it");
  });
});

describe("quote email (M3)", () => {
  const quote = {
    organization: "Aurora Tende e Pergole",
    customer: "Rossi Serramenti",
    code: "PR-2026-0412",
    productName: "Pergola bioclimatica PB-300",
    positions: 1,
    net: "8.420,00 €",
    validUntil: "18 gen 2027",
    version: 4,
    sha: "a91f3c2",
  };

  it("gives the quote's figures and says the PDF is attached, with no link to an online quote", async () => {
    const html = await render(<QuoteEmail {...quote} locale="it" />);
    for (const text of ["Il tuo preventivo", "Gentile Rossi Serramenti", "PR-2026-0412", "8.420,00 €", "18 gen 2027"])
      expect(html).toContain(text);
    expect(html).toContain("In allegato il PDF");
    expect(html).not.toContain("<a ");
  });

  it("greets nobody by the product's name, when the quote was never given a name", async () => {
    const html = await render(<QuoteEmail {...quote} customer={quote.productName} locale="it" />);
    expect(html).toContain("Buongiorno, ecco il preventivo per Pergola bioclimatica PB-300");
    expect(html).not.toContain("Gentile");
  });

  it("opens with the seller's own words when they wrote some", async () => {
    const html = await render(<QuoteEmail {...quote} message="Buongiorno, ecco il preventivo." locale="it" />);
    expect(html).toContain("Buongiorno, ecco il preventivo.");
    expect(html).not.toContain("Gentile Rossi Serramenti");
  });
});
