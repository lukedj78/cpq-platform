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
