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
import { NoticeEmail, type NoticeEmailProps } from "../src/templates/notice.tsx";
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

it.runIf(process.env.BOARDS)("renders the board emails (M5, M6, M7, M9, M10, M15, M16)", async () => {
  const boards: Record<
    string,
    Pick<NoticeEmailProps, "name" | "body" | "values" | "facts"> & { subject: string; to: string }
  > = {
    M5: {
      name: "reviewRequested",
      values: {
        by: "Luca D.",
        code: "PB-300",
        productName: "Pergola bioclimatica PB-300",
        draft: "14",
        version: "5",
      },
      facts: [
        ["Modifiche", "3"],
        ["Test", "42/42"],
        ["Configurazioni da rivedere", "3"],
      ],
      subject: messages.it.reviewRequested.subject,
      to: "giulia@auroratende.it",
    },
    M6: {
      name: "modelPublished",
      values: { by: "Giulia Neri", code: "PB-300", version: "5" },
      facts: [
        ["Versione", "v5 · 5e02b7d"],
        ["Approvata da", "Giulia Neri"],
      ],
      subject: messages.it.modelPublished.subject,
      to: "luca@auroratende.it",
    },
    M7: {
      name: "webhookFailing",
      values: { host: "erp.auroratende.it", since: "Da ieri alle 18:20", attempts: "7" },
      facts: [
        ["Endpoint", "erp.auroratende.it"],
        ["Ultimo errore", "500 · 20:14"],
        ["In coda", "4 eventi"],
      ],
      subject: messages.it.webhookFailing.subject,
      to: "luca@auroratende.it",
    },
    M9: {
      name: "eveDone",
      body: "bodyRead",
      values: {
        subject: "il listino 2027",
        code: "PA-200",
        prepared: "Ha preparato 12 proposte, ognuna con la sua fonte, e ha 2 domande per te.",
      },
      facts: [
        ["Proposte", "12"],
        ["Domande aperte", "2"],
        ["Documenti letti", "2"],
      ],
      subject: messages.it.eveDone.subjectRead,
      to: "luca@auroratende.it",
    },
    M10: {
      name: "welcome",
      body: "bodyPack",
      values: { organization: "Aurora Tende e Pergole", pack: "Tende e pergole" },
      facts: [],
      subject: messages.it.welcome.subject,
      to: "luca@auroratende.it",
    },
    M15: {
      name: "supportAccess",
      values: {
        organization: "Aurora Tende e Pergole",
        toward: "ad",
        reason: "Ticket #482: prezzo RAL 9006",
        duration: "30 minuti",
        permissions: "sola lettura",
      },
      facts: [
        ["Motivo", "Ticket #482: prezzo RAL 9006"],
        ["Durata", "30 minuti"],
        ["Permessi", "sola lettura"],
        ["Inizio", "19 dic · 20:02"],
      ],
      subject: messages.it.supportAccess.subject,
      to: "luca@auroratende.it",
    },
    M16: {
      name: "newSignIn",
      body: "code",
      values: { device: "Chrome · Windows", place: ", Milano" },
      facts: [
        ["Dispositivo", "Chrome · Windows"],
        ["Luogo", "Milano, IT (circa)"],
        ["Quando", "19 dic · 21:40"],
      ],
      subject: messages.it.newSignIn.subject,
      to: "luca@auroratende.it",
    },
  };
  for (const [id, { subject, to, ...props }] of Object.entries(boards)) {
    const html = await render(
      <NoticeEmail
        {...props}
        url="https://app.example.test/it/app"
        preferencesUrl="https://app.example.test/it/app/profile/notifications"
        organization="Aurora Tende e Pergole"
        locale="it"
      />,
    );
    writeFileSync(`${out}/${id}.email.json`, JSON.stringify({ subject: fill(subject, props.values), to, html }));
    expect(html).toContain("Preferenze email");
  }
});
