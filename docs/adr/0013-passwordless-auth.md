# ADR 0013 — Passwordless auth: passkey and email OTP

- Status: Accepted (2026-12-19, founder decision: "per la parte auth usiamo al solito OTP e passkey")
- Roadmap: F2.2

## Decision

No passwords. Users sign in with a **passkey** (WebAuthn) or a **6-digit code sent by email** (valid 10 minutes, single use, rate limited). Implemented with Better Auth's passkey and email OTP plugins. After the first sign-in the app offers to create a passkey; users manage passkeys and sessions in their profile. Invitations confirm the email with the same OTP flow. SSO (SAML/OIDC) arrives in R3.

## Consequences

- No reset-password flow; wireframes B1–B3 and B8 follow this model.
- Brute force on OTP is mitigated by attempt limits and lockout; codes are hashed at rest.
