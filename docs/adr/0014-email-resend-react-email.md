# ADR 0014 — Email: Resend, React Email + Tailwind, dev redirect

- Status: Accepted (2026-12-19, founder decision)
- Roadmap: F2.2

## Decision

Transactional email is sent with **Resend**. Templates are **React Email** components styled with **Tailwind**, in a shared `packages/emails` (or `apps/web/emails` until a second consumer exists), localised with next-intl (en, it).

In development, preview and test environments every email is redirected to a single developer address read from an environment variable (e.g. `EMAIL_DEV_REDIRECT_TO`); the original recipient is shown in a banner at the top of the email. The address is never committed to the repository.

Templates in R1: sign-in code, team invitation, quote to customer, new website request, review to approve, version published, webhook failing, website request confirmation, eve draft ready, tenant welcome (wireframes M1–M10).
