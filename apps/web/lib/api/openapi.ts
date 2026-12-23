/**
 * The OpenAPI description of REST API v1 (F6.1), served at /api/v1/openapi.json. Kept by hand next to the routes:
 * a route or a field that changes changes here in the same pull request (apps/web/lib/api/openapi.test.ts checks
 * that every route is described).
 */
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: object) => ({ "application/json": { schema } });
const ok = (description: string, schema: object, status = "200") => ({
  [status]: { description, headers: rateHeaders, content: json(schema) },
});
const errors = (...codes: (400 | 401 | 403 | 404 | 409 | 429)[]) =>
  Object.fromEntries(
    codes.map((c) => [String(c), { $ref: `#/components/responses/${c === 400 ? "Invalid" : `E${c}`}` }]),
  );
const rateHeaders = {
  "request-id": { schema: { type: "string" }, description: "Quote it when you write to support." },
  "ratelimit-limit": { schema: { type: "integer" } },
  "ratelimit-remaining": { schema: { type: "integer" } },
  "ratelimit-reset": { schema: { type: "integer" }, description: "Seconds until the window resets." },
};
const pageParams = [
  { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 25 } },
  { name: "cursor", in: "query", schema: { type: "string" }, description: "next_cursor of the previous page." },
];
const page = (item: string) => ({
  type: "object",
  required: ["data", "has_more", "next_cursor"],
  properties: {
    data: { type: "array", items: ref(item) },
    has_more: { type: "boolean" },
    next_cursor: { type: ["string", "null"] },
  },
});
const idempotency = {
  name: "Idempotency-Key",
  in: "header",
  schema: { type: "string", minLength: 1, maxLength: 255 },
  description:
    "Runs the write once: a repeat with the same key and body within 24 hours gets the first answer back, with " +
    "`idempotent-replayed: true`. The same key on another body is a 409.",
};
const external = {
  type: ["object", "null"],
  description: "Set by another system with external-reference: its own number, and when it marked this imported.",
  properties: { ref: { type: "string" }, synced_at: { type: "string", format: "date-time" } },
};
const importedParam = {
  name: "imported",
  in: "query",
  schema: { type: "boolean" },
  description: "true: only those with an external reference; false: only those without.",
};
const externalBody = {
  required: true,
  content: json({
    type: "object",
    required: ["external_ref"],
    properties: { external_ref: { type: "string", maxLength: 200, examples: ["ORD-2026-0042"] } },
  }),
};
const money = { type: "string", pattern: "^-?\\d+$", description: "Minor units (cents), as a decimal string." };
const scoped = (scope: string) => [{ apiKey: [scope] }];

export const openapi = {
  openapi: "3.1.0",
  info: {
    title: "CPQ Platform API",
    version: "1.0.0",
    description:
      "Configure, validate, price and quote the organization's published products from your own systems. " +
      "Every request carries an API key: `Authorization: Bearer cpq_live_…` (or `cpq_test_…`). The engine decides: " +
      "the same inputs on the same model version always give the same answer. Errors have one shape: " +
      "`{ error: { code, message, details? }, request_id }`. Each key may make 120 requests a minute. Writes accept `Idempotency-Key`.",
  },
  servers: [{ url: "/api/v1" }],
  security: [{ apiKey: [] }],
  tags: [{ name: "Products" }, { name: "Configurations" }, { name: "Quotes" }, { name: "Requests" }],
  paths: {
    "/products": {
      get: {
        tags: ["Products"],
        operationId: "listProducts",
        summary: "Published products",
        security: scoped("configure"),
        parameters: pageParams,
        responses: { ...ok("A page of products, by key", page("Product")), ...errors(400, 401, 403, 429) },
      },
    },
    "/products/{key}": {
      get: {
        tags: ["Products"],
        operationId: "getProduct",
        summary: "A product's published version and its model",
        security: scoped("configure"),
        parameters: [
          { name: "key", in: "path", required: true, schema: { type: "string" } },
          { name: "version", in: "query", schema: { type: "integer", minimum: 1 }, description: "Default: latest." },
        ],
        responses: { ...ok("The product", ref("ProductDetail")), ...errors(400, 401, 403, 404, 429) },
      },
    },
    "/configurations/validate": {
      post: {
        tags: ["Configurations"],
        operationId: "validateConfiguration",
        summary: "Validate and price selections; nothing is saved",
        security: scoped("configure"),
        requestBody: { required: true, content: json(ref("EvaluateInput")) },
        responses: { ...ok("The engine's answer", ref("Evaluation")), ...errors(400, 401, 403, 404, 429) },
      },
    },
    "/prices": {
      post: {
        tags: ["Configurations"],
        operationId: "priceConfiguration",
        summary: "Price selections at a date; nothing is saved",
        security: scoped("configure"),
        requestBody: { required: true, content: json(ref("EvaluateInput")) },
        responses: {
          ...ok("The price", {
            type: "object",
            properties: {
              product: ref("ProductRef"),
              version: ref("Version"),
              date: { type: "string", format: "date" },
              status: ref("Status"),
              price: ref("Price"),
            },
          }),
          ...errors(400, 401, 403, 404, 429),
        },
      },
    },
    "/configurations": {
      post: {
        tags: ["Configurations"],
        operationId: "saveConfiguration",
        summary: "Save a configuration",
        security: scoped("configure"),
        parameters: [idempotency],
        requestBody: {
          required: true,
          content: json({
            type: "object",
            required: ["product", "name", "selections"],
            properties: {
              product: { type: "string", description: "The product's key." },
              version: { type: "integer", minimum: 1, description: "Default: latest." },
              name: { type: "string", maxLength: 200 },
              selections: ref("Selections"),
            },
          }),
        },
        responses: { ...ok("Saved", ref("Configuration"), "201"), ...errors(400, 401, 403, 404, 409, 429) },
      },
    },
    "/configurations/{id}": {
      get: {
        tags: ["Configurations"],
        operationId: "getConfiguration",
        summary: "A saved configuration",
        security: scoped("configure"),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { ...ok("The configuration", ref("Configuration")), ...errors(401, 403, 404, 429) },
      },
    },
    "/quotes": {
      get: {
        tags: ["Quotes"],
        operationId: "listQuotes",
        summary: "Quotes, newest first",
        security: scoped("quotes:read"),
        parameters: [...pageParams, { name: "status", in: "query", schema: ref("QuoteStatus") }, importedParam],
        responses: { ...ok("A page of quotes", page("QuoteSummary")), ...errors(400, 401, 403, 429) },
      },
      post: {
        tags: ["Quotes"],
        operationId: "createQuote",
        summary: "Issue a quote from a saved configuration, priced today",
        security: scoped("quotes:write"),
        parameters: [idempotency],
        requestBody: {
          required: true,
          content: json({
            type: "object",
            required: ["configuration_id"],
            properties: { configuration_id: { type: "string" } },
          }),
        },
        responses: { ...ok("Issued", ref("Quote"), "201"), ...errors(400, 401, 403, 404, 429) },
      },
    },
    "/quotes/{id}": {
      get: {
        tags: ["Quotes"],
        operationId: "getQuote",
        summary: "A quote: its frozen snapshot, as the webhooks carry it, and its status",
        security: scoped("quotes:read"),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { ...ok("The quote", ref("Quote")), ...errors(401, 403, 404, 429) },
      },
    },
    "/quotes/{id}/events": {
      post: {
        tags: ["Quotes"],
        operationId: "recordQuoteEvent",
        summary: "Record what happened: sent, then accepted or declined",
        description: "An accepted quote sends `quote.accepted` to the webhooks.",
        security: scoped("quotes:write"),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, idempotency],
        requestBody: {
          required: true,
          content: json({
            type: "object",
            required: ["kind"],
            properties: { kind: { enum: ["sent", "accepted", "declined"] } },
          }),
        },
        responses: { ...ok("The quote after the event", ref("Quote"), "201"), ...errors(400, 401, 403, 404, 409, 429) },
      },
    },
    "/quotes/{id}/external-reference": {
      put: {
        tags: ["Quotes"],
        operationId: "setQuoteExternalReference",
        summary: "Mark a quote imported, with your system's own number for it",
        security: scoped("integrations:write"),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: externalBody,
        responses: { ...ok("The quote", ref("Quote")), ...errors(400, 401, 403, 404, 429) },
      },
    },
    "/requests": {
      get: {
        tags: ["Requests"],
        operationId: "listRequests",
        summary: "Requests from the website's configurator, newest first",
        security: scoped("requests:read"),
        parameters: [...pageParams, importedParam],
        responses: { ...ok("A page of requests", page("Request")), ...errors(400, 401, 403, 429) },
      },
    },
    "/requests/{id}": {
      get: {
        tags: ["Requests"],
        operationId: "getRequest",
        summary: "A request, as request.created carried it",
        security: scoped("requests:read"),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { ...ok("The request", ref("Request")), ...errors(401, 403, 404, 429) },
      },
    },
    "/requests/{id}/external-reference": {
      put: {
        tags: ["Requests"],
        operationId: "setRequestExternalReference",
        summary: "Mark a request imported, with your system's own number for it",
        security: scoped("integrations:write"),
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: externalBody,
        responses: { ...ok("The request", ref("Request")), ...errors(400, 401, 403, 404, 429) },
      },
    },
  },
  components: {
    securitySchemes: {
      apiKey: {
        type: "http",
        scheme: "bearer",
        description:
          "An API key from Settings > API keys. Scopes: `configure`, `quotes:read`, `quotes:write`, `requests:read`, " +
          "`integrations:write`. A key without the " +
          "scope an operation needs gets 403.",
      },
    },
    responses: {
      Invalid: { description: "The request is not valid", content: json(ref("Error")) },
      E401: { description: "No valid API key", content: json(ref("Error")) },
      E403: { description: "The key lacks the scope", content: json(ref("Error")) },
      E404: { description: "Not found in the key's organization", content: json(ref("Error")) },
      E409: { description: "In conflict with the current state", content: json(ref("Error")) },
      E429: {
        description: "Too many requests; retry after `retry-after` seconds",
        content: json(ref("Error")),
      },
    },
    schemas: {
      Error: {
        type: "object",
        required: ["error", "request_id"],
        properties: {
          error: {
            type: "object",
            required: ["code", "message"],
            properties: {
              code: {
                enum: [
                  "invalid_request",
                  "unauthorized",
                  "forbidden",
                  "not_found",
                  "conflict",
                  "rate_limited",
                  "internal",
                ],
              },
              message: { type: "string" },
              details: { description: "For invalid_request, `field` names the input at fault." },
            },
          },
          request_id: { type: "string" },
        },
      },
      Selections: {
        type: "object",
        additionalProperties: { type: ["string", "number", "boolean", "array"] },
        description: "Attribute id → chosen value, as the model defines its attributes.",
      },
      Status: { enum: ["valid", "validWithWarnings", "incomplete", "invalid"] },
      QuoteStatus: { enum: ["draft", "sent", "accepted", "declined", "expired"] },
      ProductRef: {
        type: "object",
        properties: { id: { type: "string" }, key: { type: "string" }, name: { type: "string" } },
      },
      Version: {
        type: "object",
        properties: {
          id: { type: "string" },
          number: { type: "integer" },
          document_sha256: { type: "string" },
          published_at: { type: "string", format: "date-time" },
        },
      },
      Product: {
        allOf: [ref("ProductRef"), { type: "object", properties: { version: ref("Version") } }],
      },
      ProductDetail: {
        allOf: [
          ref("Product"),
          { type: "object", properties: { model: { type: "object", description: "The product model." } } },
        ],
      },
      EvaluateInput: {
        type: "object",
        required: ["product", "selections"],
        properties: {
          product: { type: "string", description: "The product's key." },
          version: { type: "integer", minimum: 1, description: "Default: latest." },
          selections: ref("Selections"),
          date: { type: "string", format: "date", description: "Price date. Default: today (UTC)." },
          customer_id: { type: "string", description: "Prices with this customer's list, if it has one." },
        },
      },
      Explanation: {
        type: "object",
        properties: {
          kind: { enum: ["constraint", "rule", "lookahead"] },
          id: { type: "string" },
          message: { type: "string" },
          messages: { type: "object", additionalProperties: { type: "string" } },
          values: { type: "object" },
        },
      },
      Price: {
        oneOf: [
          {
            type: "object",
            properties: {
              ok: { const: true },
              currency: { type: "string" },
              price_list: { type: "object", properties: { id: { type: "string" }, version: { type: "integer" } } },
              lines: {
                type: "array",
                items: {
                  type: "object",
                  properties: { id: { type: "string" }, label: { type: "string" }, amount: money },
                },
              },
              unit_net: money,
              quantity: { type: "integer" },
              line_total: money,
              tier_discount: money,
              net: money,
              vat: money,
              gross: money,
            },
          },
          { type: "object", properties: { ok: { const: false }, reason: { type: "string" } } },
        ],
      },
      Evaluation: {
        type: "object",
        properties: {
          product: ref("ProductRef"),
          version: ref("Version"),
          date: { type: "string", format: "date" },
          status: ref("Status"),
          values: { type: "object" },
          formulas: { type: "object" },
          missing: { type: "array", items: { type: "string" } },
          violations: { type: "array", items: ref("Explanation") },
          warnings: { type: "array", items: ref("Explanation") },
          selection_errors: { type: "array", items: { type: "object" } },
          ignored_selections: { type: "array", items: { type: "string" } },
          price: ref("Price"),
        },
      },
      Configuration: {
        type: "object",
        properties: {
          id: { type: "string" },
          code: { type: "string", examples: ["CFG-2612-7KQ"] },
          name: { type: "string" },
          source: { enum: ["team", "widget"] },
          status: ref("Status"),
          product: ref("ProductRef"),
          version: ref("Version"),
          selections: ref("Selections"),
          price: {
            type: ["object", "null"],
            properties: { gross: money, currency: { type: "string" } },
          },
          customer_id: { type: ["string", "null"] },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
      QuoteSummary: {
        type: "object",
        properties: {
          id: { type: "string" },
          code: { type: "string" },
          title: { type: "string" },
          status: ref("QuoteStatus"),
          product: { type: "object", properties: { key: { type: "string" }, name: { type: "string" } } },
          configuration: { type: "object", properties: { code: { type: "string" } } },
          customer_id: { type: ["string", "null"] },
          total: { type: "object", properties: { gross: money, currency: { type: "string" } } },
          positions: { type: "integer" },
          price_date: { type: "string", format: "date" },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
          sent_at: { type: ["string", "null"], format: "date-time" },
          expires_at: { type: ["string", "null"], format: "date-time" },
          external,
        },
      },
      Quote: {
        type: "object",
        description: "The same `data` a quote.created webhook carries, with the status and its events.",
        properties: {
          id: { type: "string" },
          code: { type: "string" },
          title: { type: "string" },
          issued_at: { type: "string", format: "date-time" },
          price_date: { type: "string", format: "date" },
          issuer: { type: "object" },
          product: ref("ProductRef"),
          model_version: {
            type: "object",
            properties: { id: { type: "string" }, number: { type: "integer" }, document_sha256: { type: "string" } },
          },
          configuration: { type: "object", properties: { id: { type: "string" }, code: { type: "string" } } },
          selections: ref("Selections"),
          breakdown: { type: "object", description: "The engine's price breakdown, frozen at issue." },
          total: { type: "object", properties: { gross: money, currency: { type: "string" } } },
          positions: { type: "integer" },
          status: ref("QuoteStatus"),
          sent_at: { type: ["string", "null"], format: "date-time" },
          expires_at: { type: ["string", "null"], format: "date-time" },
          external,
          events: {
            type: "array",
            items: {
              type: "object",
              properties: { kind: { enum: ["sent", "accepted", "declined"] }, at: { type: "string" } },
            },
          },
        },
      },
      Request: {
        type: "object",
        description: "The same `data` a request.created webhook carries, with its status and external reference.",
        properties: {
          id: { type: "string" },
          created_at: { type: "string", format: "date-time" },
          locale: { type: "string" },
          contact: {
            type: "object",
            properties: {
              name: { type: "string" },
              email: { type: "string" },
              phone: { type: ["string", "null"] },
              postcode: { type: ["string", "null"] },
              message: { type: ["string", "null"] },
            },
          },
          configuration: {
            type: "object",
            properties: {
              id: { type: "string" },
              code: { type: "string" },
              status: ref("Status"),
              selections: ref("Selections"),
              price: { type: ["object", "null"], properties: { gross: money, currency: { type: "string" } } },
            },
          },
          product: ref("ProductRef"),
          model_version: {
            type: "object",
            properties: { id: { type: "string" }, number: { type: "integer" }, document_sha256: { type: "string" } },
          },
          status: { enum: ["new", "handled", "archived"] },
          external,
        },
      },
    },
  },
} as const;
