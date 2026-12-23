/**
 * Example: quote from the command line, the way a sales app or a shop would, using only the SDK.
 *
 * - With a product only, lists what can be chosen.
 * - With choices, asks the engine: what is missing or not allowed, and the price.
 * - With --quote "Customer name", saves the configuration and issues the quote.
 *
 * The engine decides validity and price; this program only shows its answer.
 *
 * Run: CPQ_URL=https://cpq.example.com CPQ_API_KEY=cpq_live_… node examples/quote-cli.ts porta larghezza=3000 manto=acciaio --quote "Rossi Srl"
 */
import { CpqApiError, CpqClient, type Price, type Selections } from "../src/index.ts";

const env = (name: string) => {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
};

const cpq = new CpqClient({ apiKey: env("CPQ_API_KEY"), baseUrl: env("CPQ_URL") });
const money = (cents: string, currency: string) => `${(Number(cents) / 100).toFixed(2)} ${currency}`;

/** `larghezza=3000 manto=acciaio motore=true` → selections, numbers and booleans as such. */
function selectionsOf(args: string[]): Selections {
  const out: Selections = {};
  for (const a of args) {
    const [k, v] = a.split("=", 2);
    if (!k || v === undefined) throw new Error(`"${a}" is not attribute=value`);
    out[k] = v === "true" ? true : v === "false" ? false : v !== "" && !Number.isNaN(Number(v)) ? Number(v) : v;
  }
  return out;
}

function showPrice(price: Price) {
  if (!price.ok) return console.log("No price yet:", price);
  for (const l of price.lines) console.log(`  ${l.label.padEnd(30)} ${money(l.amount, price.currency)}`);
  console.log(`  ${"Total".padEnd(30)} ${money(price.gross, price.currency)} (VAT included)`);
}

async function main(argv: string[]) {
  const quoteAt = argv.indexOf("--quote");
  const customer = quoteAt >= 0 ? argv[quoteAt + 1] : undefined;
  const [product, ...choices] = quoteAt >= 0 ? argv.slice(0, quoteAt) : argv;

  if (!product) {
    for await (const p of cpq.products.all()) console.log(`${p.key.padEnd(24)} ${p.name} (v${p.version.number})`);
    return;
  }
  if (!choices.length) {
    const detail = await cpq.products.get(product);
    const attributes = (detail.model.attributes ?? []) as { id: string; type: string; options?: { id: string }[] }[];
    for (const a of attributes)
      console.log(`${a.id.padEnd(24)} ${a.type}${a.options ? `: ${a.options.map((o) => o.id).join(", ")}` : ""}`);
    return;
  }

  const selections = selectionsOf(choices);
  const answer = await cpq.configurations.validate({ product, selections });
  console.log(`${answer.product.name}, version ${answer.version.number}: ${answer.status}`);
  for (const m of answer.missing) console.log(`  missing: ${m}`);
  for (const v of answer.violations) console.log(`  not allowed: ${v.message}`);
  for (const w of answer.warnings) console.log(`  warning: ${w.message}`);
  if (answer.status === "valid" || answer.status === "validWithWarnings") showPrice(answer.price);

  if (!customer) return;
  if (answer.status === "incomplete" || answer.status === "invalid")
    throw new Error("the engine does not accept this configuration: no quote");
  const configuration = await cpq.configurations.create({ product, name: customer, selections });
  const quote = await cpq.quotes.create({ configuration_id: configuration.id });
  console.log(`Quote ${quote.code} for ${customer}: ${money(quote.total.gross, quote.total.currency)}`);
}

main(process.argv.slice(2)).catch((e) => {
  // An API refusal carries its code and the request id to quote to support.
  if (e instanceof CpqApiError) console.error(`${e.code}: ${e.message} (request ${e.requestId})`);
  else console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
