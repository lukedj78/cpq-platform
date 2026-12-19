# ADR 0006 — Data residency: EU

- Status: Accepted (2026-12-19, founder decision)
- Roadmap: F0.3.7

`stack.data_residency = "eu"` (`data_residency.py decide`). Database (Neon), hosting functions (Vercel) and AI providers are configured in EU regions; services without an EU option are listed in `docs/compliance/subprocessors.md` with their transfer basis. No avoidance of the US CLOUD Act is required (answer "no"); no sensitive data categories declared. Revisit if a customer in public administration, healthcare or finance requires `eu-sovereign`.
