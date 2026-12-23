/**
 * Example: a small bridge between the CPQ and a company's ERP, using only the SDK.
 *
 * - Receives webhooks on POST /cpq-webhooks, checks the signature, and hands accepted quotes and site requests to
 *   the ERP (here: a log line).
 * - At start, catches up with what it missed while it was down: the accepted quotes and the requests no system has
 *   imported yet. Each one it imports is marked with the ERP's own number, so the next run skips it.
 *
 * Run: CPQ_URL=https://cpq.example.com CPQ_API_KEY=cpq_live_… CPQ_WEBHOOK_SECRET=whsec_… node examples/erp-bridge.ts
 */
import { createServer } from "node:http";
import { CpqClient, type Quote, verifyWebhook, WebhookVerificationError } from "../src/index.ts";

const env = (name: string) => {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
};

const cpq = new CpqClient({ apiKey: env("CPQ_API_KEY"), baseUrl: env("CPQ_URL") });
const secret = env("CPQ_WEBHOOK_SECRET");

/** Where the ERP would open an order. Idempotent by the quote's id: a webhook can arrive more than once. */
const imported = new Set<string>();
async function openOrder(quote: Pick<Quote, "id" | "code" | "total" | "selections">) {
  if (imported.has(quote.id)) return;
  imported.add(quote.id);
  const order = `ORD-${imported.size}`;
  console.log(`ERP: ${order} from ${quote.code}, ${Number(quote.total.gross) / 100} ${quote.total.currency}`);
  await cpq.quotes.setExternalReference(quote.id, order);
}

// Catch up: the accepted quotes and the requests not imported yet.
for await (const q of cpq.quotes.all({ status: "accepted", imported: false }))
  await openOrder(await cpq.quotes.get(q.id));
for await (const r of cpq.requests.all({ imported: false })) {
  console.log(`ERP: lead from ${r.contact.name} for ${r.product.name}`);
  await cpq.requests.setExternalReference(r.id, `LEAD-${r.configuration.code}`);
}

createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/cpq-webhooks") return res.writeHead(404).end();
  let body = "";
  for await (const chunk of req) body += chunk;
  try {
    const event = await verifyWebhook(secret, req.headers, body);
    if (event.type === "quote.accepted") await openOrder(event.data as unknown as Quote);
    if (event.type === "request.created") console.log("ERP: new request from the website", event.data);
    res.writeHead(204).end();
  } catch (e) {
    // A bad signature gets 400 and is not retried by anyone honest; anything else is 500 and retried by the CPQ.
    res.writeHead(e instanceof WebhookVerificationError ? 400 : 500).end();
  }
}).listen(8787, () => console.log("Listening on http://localhost:8787/cpq-webhooks"));
