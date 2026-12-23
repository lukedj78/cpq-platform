# @cpq-platform/sdk

The TypeScript client of the CPQ Platform REST API v1, and webhook verification for receivers. No dependencies: it
runs wherever `fetch` and Web Crypto exist (Node 20+, Deno, Bun, edge workers), and under Node's own TypeScript
type stripping.

```ts
import { CpqClient, verifyWebhook } from "@cpq-platform/sdk";

const cpq = new CpqClient({ apiKey: process.env.CPQ_API_KEY!, baseUrl: "https://<app>" });
const answer = await cpq.configurations.validate({ product: "porta", selections: { larghezza: 3000 } });

const event = await verifyWebhook(process.env.CPQ_WEBHOOK_SECRET!, request.headers, rawBody);
```

- API guide: [docs/integrations/api.md](../../docs/integrations/api.md)
- Webhook events: [docs/integrations/webhooks.md](../../docs/integrations/webhooks.md)
- A whole ERP bridge: [examples/erp-bridge.ts](examples/erp-bridge.ts)
- Quoting from the command line, as a sales app or a shop would: [examples/quote-cli.ts](examples/quote-cli.ts)
