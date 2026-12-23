/** Shapes of REST API v1, as /api/v1/openapi.json describes them. Money is minor units in a decimal string. */

export type Selections = Record<string, string | number | boolean | (string | number)[]>;
export type Status = "valid" | "validWithWarnings" | "incomplete" | "invalid";
export type QuoteStatus = "draft" | "sent" | "accepted" | "declined" | "expired";
export type QuoteEventKind = "sent" | "accepted" | "declined";

export interface Page<T> {
  data: T[];
  has_more: boolean;
  next_cursor: string | null;
}

export interface PageQuery {
  limit?: number;
  cursor?: string;
}

export interface ProductRef {
  id: string;
  key: string;
  name: string;
}

export interface Version {
  id: string;
  number: number;
  document_sha256: string;
  published_at: string;
}

export interface Product extends ProductRef {
  version: Version;
}

export interface ProductDetail extends Product {
  /** The product model: attributes, constraints, rules, modules. */
  model: Record<string, unknown>;
}

export interface EvaluateInput {
  /** The product's key. */
  product: string;
  /** Default: the latest published version. */
  version?: number;
  selections: Selections;
  /** Price date, YYYY-MM-DD. Default: today (UTC). */
  date?: string;
  customer_id?: string;
}

export interface Explanation {
  kind: "constraint" | "rule" | "lookahead";
  id: string;
  message: string;
  messages?: Record<string, string>;
  values: Record<string, unknown>;
}

export type Price =
  | {
      ok: true;
      currency: string;
      price_list: { id: string; version: number };
      lines: { id: string; label: string; amount: string; detail?: string }[];
      unit_net: string;
      quantity: number;
      line_total: string;
      tier_discount: string;
      net: string;
      vat: string;
      gross: string;
    }
  | { ok: false; reason: string };

export interface Evaluation {
  product: ProductRef;
  version: Version;
  date: string;
  status: Status;
  values: Record<string, unknown>;
  formulas: Record<string, number | { min: number; max: number }>;
  missing: string[];
  violations: Explanation[];
  warnings: Explanation[];
  selection_errors: { attr: string; message: string }[];
  ignored_selections: string[];
  price: Price;
}

export interface PriceAnswer {
  product: ProductRef;
  version: Version;
  date: string;
  status: Status;
  price: Price;
}

export interface NewConfiguration {
  product: string;
  version?: number;
  name: string;
  selections: Selections;
}

export interface Configuration {
  id: string;
  code: string;
  name: string;
  source: "team" | "widget";
  status: Status;
  product: ProductRef;
  version: Version;
  selections: Selections;
  price: { gross: string; currency: string } | null;
  customer_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuoteSummary {
  id: string;
  code: string;
  title: string;
  status: QuoteStatus;
  product: { key: string; name: string };
  configuration: { code: string };
  customer_id: string | null;
  total: { gross: string; currency: string };
  positions: number;
  price_date: string;
  created_at: string;
  updated_at: string;
  sent_at: string | null;
  expires_at: string | null;
  external: ExternalRef | null;
}

/** Another system's own number for a quote or a request, and when it marked it imported. */
export interface ExternalRef {
  ref: string;
  synced_at: string;
}

/** A request from the website's configurator: the same `data` a request.created webhook carries. */
export interface SiteRequest {
  id: string;
  created_at: string;
  locale: string;
  contact: { name: string; email: string; phone: string | null; postcode: string | null; message: string | null };
  configuration: {
    id: string;
    code: string;
    status: Status;
    selections: Selections;
    price: { gross: string; currency: string } | null;
  };
  product: ProductRef;
  model_version: { id: string; number: number; document_sha256: string };
  status: "new" | "handled" | "archived";
  external: ExternalRef | null;
}

/** The quote's frozen snapshot, the same `data` a quote.created webhook carries, with its status and events. */
export interface Quote {
  id: string;
  code: string;
  title: string;
  issued_at: string;
  price_date: string;
  issuer: { name: string } & Record<string, unknown>;
  product: ProductRef;
  model_version: { id: string; number: number; document_sha256: string };
  configuration: { id: string; code: string };
  selections: Selections;
  breakdown: Record<string, unknown>;
  total: { gross: string; currency: string };
  positions: number;
  status: QuoteStatus;
  sent_at: string | null;
  expires_at: string | null;
  external: ExternalRef | null;
  events: { kind: QuoteEventKind; at: string }[];
}

export type ApiErrorCode =
  | "invalid_request"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "rate_limited"
  | "internal"
  | "network"
  | "timeout";
