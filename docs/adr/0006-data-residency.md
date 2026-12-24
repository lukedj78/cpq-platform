# ADR 0006 — Data residency: EU

- Status: Accepted (2026-12-19, founder decision)
- Roadmap: F0.3.7

`stack.data_residency = "eu"` (`data_residency.py decide`). Database (Neon), hosting functions (Vercel) and AI providers are configured in EU regions; services without an EU option are listed in `docs/compliance/subprocessors.md` with their transfer basis. No avoidance of the US CLOUD Act is required (answer "no"); no sensitive data categories declared. Revisit if a customer in public administration, healthcare or finance requires `eu-sovereign`.

## Provisional exception: eve's model (2026-12-24, founder decision)

While the product is a prototype, eve reaches its model through Vercel's AI Gateway (`EVE_MODEL=gateway:<model>`) or directly on Anthropic's API with the organization's own key (below), turned on organization by organization through the `eve` capability, with test data only. The gateway's request logs and billing records stay in the US, and the model's provider is chosen by the gateway; Anthropic's API processes requests outside the EU. Neither meets the rule above. eve's sessions run on Vercel Workflow, whose state stays in the region where the run starts (fra1).

Review it before any customer's real documents reach eve: then the model moves to an EU region (the gateway's EU endpoint, or a provider's EU region) and `docs/compliance/subprocessors.md` gets its row. The provider sits behind `apps/web/agent/lib/model.ts`, so the change is one environment value and one branch there.

An organization can also bring its own Anthropic key (BYOK, board C14, 2026-12-24): eve then runs on that organization's account, under the same exception. The key is stored encrypted per organization (`ai_keys`, `EVE_KEYS_SECRET`) and never serves another organization.
