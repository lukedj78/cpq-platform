/**
 * Renders the emails with the boards' data into BOARDS_OUT (default /tmp/boards) as <id>.email.json, for the
 * board captures in apps/web/e2e/boards. Runs only with BOARDS=1: Playwright's own JSX transform can't render
 * React Email, so the capture asks this test for the HTML.
 */
import { writeFileSync } from "node:fs";
import { render } from "@react-email/components";
import { expect, it } from "vitest";
import { fill, messages } from "../src/messages.ts";
import { InvitationEmail } from "../src/templates/invitation.tsx";
import { QuoteEmail } from "../src/templates/quote.tsx";
import { SiteRequestEmail } from "../src/templates/site-request.tsx";
import { SiteRequestReceivedEmail } from "../src/templates/site-request-received.tsx";

const out = process.env.BOARDS_OUT ?? "/tmp/boards";

it.runIf(process.env.BOARDS)("renders the board emails (M2)", async () => {
  const values = {
    inviter: "Giulia Neri",
    organization: "Aurora Tende e Pergole",
    role: "modeler",
    email: "marco@auroratende.it",
  };
  const html = await render(<InvitationEmail {...values} url="https://app.example.test/it/invite/abc" locale="it" />);
  const mail = { subject: fill(messages.it.invitation.subject, values), to: values.email, html };
  writeFileSync(`${out}/M2.email.json`, JSON.stringify(mail));
  expect(html).toContain("Modellatore");
});

it.runIf(process.env.BOARDS)("renders the board emails (M3)", async () => {
  const values = { code: "PR-2026-0412", productName: "Pergola bioclimatica" };
  const html = await render(
    <QuoteEmail
      {...values}
      organization="Aurora Tende e Pergole"
      customer="Rossi Serramenti"
      positions={2}
      net="8.420,00 €"
      validUntil="18 gen 2027"
      version={4}
      sha="a91f3c2"
      locale="it"
    />,
  );
  const mail = { subject: fill(messages.it.quote.subject, values), to: "acquisti@rossiserramenti.it", html };
  writeFileSync(`${out}/M3.email.json`, JSON.stringify(mail));
  expect(html).toContain("PR-2026-0412");
});

it.runIf(process.env.BOARDS)("renders the board emails (M4)", async () => {
  const values = { productName: "Pergola PB-300" };
  const html = await render(
    <SiteRequestEmail
      {...values}
      organization="Aurora Tende e Pergole"
      customer="Marta Galli · Bergamo"
      productLine="PB-300 · 4.000 × 3.500"
      code="CFG-7K2Q-9X"
      estimate="3.043,60 €"
      url="https://app.example.test/it/app/requests?id=r1"
      locale="it"
    />,
  );
  const mail = { subject: fill(messages.it.siteRequest.subject, values), to: "sara@auroratende.it", html };
  writeFileSync(`${out}/M4.email.json`, JSON.stringify(mail));
  expect(html).toContain("CFG-7K2Q-9X");
});

it.runIf(process.env.BOARDS)("renders the board emails (M8)", async () => {
  const html = await render(
    <SiteRequestReceivedEmail
      organization="Aurora Tende e Pergole"
      firstName="Marta"
      productName="Pergola bioclimatica"
      productLine="PB-300 · 4.000 × 3.500"
      code="CFG-7K2Q-9X"
      url="https://auroratende.it/pergole?cpq=CFG-7K2Q-9X"
      locale="it"
    />,
  );
  const mail = { subject: messages.it.siteRequestReceived.subject, to: "marta.galli@example.com", html };
  writeFileSync(`${out}/M8.email.json`, JSON.stringify(mail));
  expect(html).toContain("CFG-7K2Q-9X");
});
