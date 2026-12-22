import type {
  ApiErrorCode,
  Configuration,
  EvaluateInput,
  Evaluation,
  NewConfiguration,
  Page,
  PageQuery,
  PriceAnswer,
  Product,
  ProductDetail,
  Quote,
  QuoteEventKind,
  QuoteStatus,
  QuoteSummary,
} from "./types.ts";

/** An answer that is not a success: the API's own error, or `network` / `timeout` when there was no answer. */
export class CpqApiError extends Error {
  readonly status: number | null;
  readonly code: ApiErrorCode;
  readonly requestId: string | null;
  readonly details?: unknown;

  constructor(
    status: number | null,
    code: ApiErrorCode,
    message: string,
    requestId: string | null = null,
    details?: unknown,
  ) {
    super(message);
    this.name = "CpqApiError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.details = details;
  }
}

export interface CpqClientOptions {
  /** cpq_live_… or cpq_test_…, from Settings > API keys. */
  apiKey: string;
  /** The app's address, e.g. https://cpq.example.com. The client adds /api/v1. */
  baseUrl: string;
  /** Per attempt. Default 10 s. */
  timeoutMs?: number;
  /** Retries after the first attempt. Default 2. */
  maxRetries?: number;
  /** For tests and other runtimes. Default: the global fetch. */
  fetch?: typeof fetch;
  /** Waits between retries. Default: setTimeout. */
  sleep?: (ms: number) => Promise<void>;
}

type Method = "GET" | "POST";

const RETRY_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * The client of REST API v1. Retries, with a growing pause and the server's `retry-after`:
 * - a GET on a network error, a timeout, 429 or 5xx;
 * - a POST only on 429, which the server answers before doing anything. A POST that timed out or failed may have
 *   been done, so it is not repeated: read the state back (a quote list, a configuration) before trying again.
 */
export class CpqClient {
  private readonly base: string;
  private readonly opts: Required<Omit<CpqClientOptions, "baseUrl" | "apiKey">> & { apiKey: string };

  constructor(o: CpqClientOptions) {
    if (!/^cpq_(live|test)_/.test(o.apiKey)) throw new Error("apiKey must start with cpq_live_ or cpq_test_");
    this.base = `${o.baseUrl.replace(/\/+$/, "")}/api/v1`;
    this.opts = {
      apiKey: o.apiKey,
      timeoutMs: o.timeoutMs ?? 10_000,
      maxRetries: o.maxRetries ?? 2,
      fetch: o.fetch ?? globalThis.fetch.bind(globalThis),
      sleep: o.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))),
    };
  }

  // -------------------------------------------------------------------------------------------------------------
  // Products

  products = {
    /** One page of the published products, by key. */
    list: (q: PageQuery = {}) => this.request<Page<Product>>("GET", "/products", { query: q }),
    /** Every published product, page after page. */
    all: (q: Omit<PageQuery, "cursor"> = {}) => this.paginate((cursor) => this.products.list({ ...q, cursor })),
    /** The latest published version (or `version`) and its model. */
    get: (key: string, version?: number) =>
      this.request<ProductDetail>("GET", `/products/${encodeURIComponent(key)}`, { query: { version } }),
  };

  // -------------------------------------------------------------------------------------------------------------
  // Configurations

  configurations = {
    /** The engine's answer and the price; nothing is saved. */
    validate: (input: EvaluateInput) => this.request<Evaluation>("POST", "/configurations/validate", { body: input }),
    /** Saves a configuration on a published product. */
    create: (input: NewConfiguration) => this.request<Configuration>("POST", "/configurations", { body: input }),
    get: (id: string) => this.request<Configuration>("GET", `/configurations/${encodeURIComponent(id)}`),
  };

  /** The price at a date; nothing is saved. */
  price = (input: EvaluateInput) => this.request<PriceAnswer>("POST", "/prices", { body: input });

  // -------------------------------------------------------------------------------------------------------------
  // Quotes

  quotes = {
    list: (q: PageQuery & { status?: QuoteStatus } = {}) =>
      this.request<Page<QuoteSummary>>("GET", "/quotes", { query: q }),
    all: (q: { limit?: number; status?: QuoteStatus } = {}) =>
      this.paginate((cursor) => this.quotes.list({ ...q, cursor })),
    get: (id: string) => this.request<Quote>("GET", `/quotes/${encodeURIComponent(id)}`),
    /** Issues a quote from a saved configuration, priced today. */
    create: (input: { configuration_id: string }) => this.request<Quote>("POST", "/quotes", { body: input }),
    /** Records `sent`, then `accepted` or `declined`. Accepted sends quote.accepted to the webhooks. */
    record: (id: string, kind: QuoteEventKind) =>
      this.request<Quote>("POST", `/quotes/${encodeURIComponent(id)}/events`, { body: { kind } }),
  };

  // -------------------------------------------------------------------------------------------------------------

  private async *paginate<T>(next: (cursor: string | undefined) => Promise<Page<T>>): AsyncGenerator<T> {
    let cursor: string | undefined;
    do {
      const page = await next(cursor);
      yield* page.data;
      cursor = page.has_more && page.next_cursor ? page.next_cursor : undefined;
    } while (cursor);
  }

  private url(path: string, query?: object) {
    const u = new URL(this.base + path);
    for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined) u.searchParams.set(k, String(v));
    return u.toString();
  }

  /** The pause before retry `attempt` (1, 2, …): the server's retry-after, else 0.5 s, 1 s, 2 s… with jitter. */
  private pause(attempt: number, retryAfter: string | null) {
    const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds, 60) * 1000;
    const base = 500 * 2 ** (attempt - 1);
    return base / 2 + Math.random() * (base / 2);
  }

  async request<T>(method: Method, path: string, o: { query?: object; body?: unknown } = {}): Promise<T> {
    const url = this.url(path, o.query);
    for (let attempt = 0; ; attempt++) {
      const last = attempt >= this.opts.maxRetries;
      let res: Response;
      try {
        res = await this.opts.fetch(url, {
          method,
          headers: {
            authorization: `Bearer ${this.opts.apiKey}`,
            accept: "application/json",
            ...(o.body === undefined ? {} : { "content-type": "application/json" }),
          },
          body: o.body === undefined ? undefined : JSON.stringify(o.body),
          signal: AbortSignal.timeout(this.opts.timeoutMs),
        });
      } catch (e) {
        const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
        if (method === "GET" && !last) {
          await this.opts.sleep(this.pause(attempt + 1, null));
          continue;
        }
        throw new CpqApiError(
          null,
          timeout ? "timeout" : "network",
          timeout ? `no answer within ${this.opts.timeoutMs} ms` : e instanceof Error ? e.message : "network error",
        );
      }
      if (res.ok) return (await res.json()) as T;
      const retryable = res.status === 429 || (method === "GET" && RETRY_STATUS.has(res.status));
      if (retryable && !last) {
        await this.opts.sleep(this.pause(attempt + 1, res.headers.get("retry-after")));
        continue;
      }
      let body: { error?: { code?: ApiErrorCode; message?: string; details?: unknown }; request_id?: string } = {};
      try {
        body = (await res.json()) as typeof body;
      } catch {
        // not JSON: keep the status
      }
      throw new CpqApiError(
        res.status,
        body.error?.code ?? (res.status >= 500 ? "internal" : "invalid_request"),
        body.error?.message ?? `HTTP ${res.status}`,
        body.request_id ?? res.headers.get("request-id"),
        body.error?.details,
      );
    }
  }
}
