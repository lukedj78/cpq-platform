import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createDb, schema } from "@cpq-platform/db";
import { capabilityService } from "@cpq-platform/services";
import { expect, type Page, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { newOrganization } from "./helpers";

/**
 * Board B15, ADR 0019 decision 5: an agent such as Claude Code connects to the MCP with OAuth, as an MCP client
 * does: the 401 names the resource metadata, the agent registers itself, the person approves on the consent page,
 * and the token from the code reaches the tools, in the organization the person picked.
 */
const CALLBACK = "http://127.0.0.1:53682/callback";
const serverLog = () => readFileSync(process.env.E2E_SERVER_LOG ?? "/tmp/dev.log", "utf8");

/** The sign-in code the server printed after `from` (no email locally). */
async function codeAfter(from: number) {
  for (let i = 0; i < 120; i++) {
    const m = [
      ...serverLog()
        .slice(from)
        .matchAll(/sign-in code \(email not sent: .*?\): (\d{6})/g),
    ].at(-1);
    if (m?.[1]) return m[1];
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("no sign-in code in the server log");
}

async function json(response: { json(): Promise<unknown> }) {
  return (await response.json()) as Record<string, unknown>;
}

/** Opens the agent's authorization in the browser and returns the code the callback receives. */
/** What each page asked the auth API and what went wrong in it, told when a wait runs out. */
const trail = new WeakMap<Page, string[]>();
function watch(page: Page) {
  const lines: string[] = [];
  trail.set(page, lines);
  page.on("response", (r) => {
    if (!r.url().includes("/api/auth/")) return;
    lines.push(`${r.status()} ${r.request().method()} ${r.url().split("?")[0]}`);
    if (r.url().includes("/oauth2/consent"))
      r.text()
        .then((t) => lines.push(`  answered ${t.slice(0, 300)}`))
        .catch(() => {});
  });
  page.on("requestfailed", (r) => lines.push(`failed ${r.url().split("?")[0]}: ${r.failure()?.errorText}`));
  page.on("pageerror", (e) => lines.push(`page error: ${e.message}`));
  page.on("framenavigated", (f) => {
    if (f === page.mainFrame()) lines.push(`at ${f.url().slice(0, 160)}`);
  });
}

/**
 * Clicks «Autorizza» until the page answers by asking the auth API: a click that lands before the page is hydrated
 * does nothing, and the test would wait for a redirect that never comes.
 */
async function approve(page: Page) {
  const button = page.getByRole("button", { name: "Autorizza" });
  await expect(async () => {
    const asked = page.waitForRequest((r) => r.url().includes("/api/auth/") && r.method() === "POST", {
      timeout: 3_000,
    });
    await button.click();
    await asked;
  }).toPass({ timeout: 30_000 });
}

/** `promise`, or after a minute an error that says where the page is, instead of the test's own silent timeout. */
async function within<T>(promise: Promise<T>, page: Page, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(async () => {
      const text = (
        await page
          .locator("body")
          .innerText()
          .catch(() => "")
      ).slice(0, 300);
      const seen = (trail.get(page) ?? []).slice(-12).join("\n");
      reject(new Error(`${what}: still at ${page.url()} after a minute — ${text}\n${seen}`));
    }, 60_000);
  });
  try {
    return await Promise.race([promise, late]);
  } finally {
    clearTimeout(timer);
  }
}

async function authorize(page: Page, endpoint: string, clientId: string, challenge: string, app: string) {
  watch(page);
  let resolve: (url: URL) => void = () => {};
  const callback = new Promise<URL>((r) => {
    resolve = r;
  });
  await page.route(`${CALLBACK}**`, (route) => {
    resolve(new URL(route.request().url()));
    return route.fulfill({ contentType: "text/html", body: "<p>ok</p>" });
  });
  const url = new URL(endpoint);
  for (const [k, v] of Object.entries({
    response_type: "code",
    client_id: clientId,
    redirect_uri: CALLBACK,
    scope: "configure offline_access",
    state: "s1",
    code_challenge: challenge,
    code_challenge_method: "S256",
    resource: `${app}/api/mcp`,
  }))
    url.searchParams.set(k, v);
  await page.goto(url.toString());
  return { callback };
}

test("an agent connects to the MCP with OAuth after the person approves it (B15)", async ({
  page,
  request,
  baseURL,
  browser,
}) => {
  const app = new URL(baseURL ?? "http://localhost:3100").origin;
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  // The MCP is a function the operator turns on for the tenant (F2.10, board P2).
  const db = createDb(process.env.DATABASE_URL);
  const [owner] = await db
    .select({ organizationId: schema.member.organizationId })
    .from(schema.member)
    .innerJoin(schema.user, eq(schema.user.id, schema.member.userId))
    .where(eq(schema.user.email, email));
  const organizationId = owner?.organizationId ?? "";
  await capabilityService.set(db, { userId: "e2e-operator", role: "platform-owner" }, organizationId, "mcp", true);

  // 1. Without a token the MCP says where to learn how to get one.
  const refused = await request.post("/api/mcp", {
    data: { jsonrpc: "2.0", id: 1, method: "tools/list" },
    headers: { accept: "application/json, text/event-stream" },
  });
  expect(refused.status()).toBe(401);
  const challenge = refused.headers()["www-authenticate"] ?? "";
  const metadataUrl = /resource_metadata="([^"]+)"/.exec(challenge)?.[1];
  expect(metadataUrl).toBe(`${app}/.well-known/oauth-protected-resource/api/mcp`);

  // 2. The resource names its authorization server, whose metadata names the endpoints.
  const resource = await json(await request.get(new URL(metadataUrl ?? "").pathname));
  expect(resource.resource).toBe(`${app}/api/mcp`);
  const issuer = new URL(String((resource.authorization_servers as string[])[0]));
  const server = await json(await request.get(`/.well-known/oauth-authorization-server${issuer.pathname}`));
  expect(server.scopes_supported).toEqual(expect.arrayContaining(["configure"]));

  // 3. The agent registers itself, as Claude Code does (a public client with PKCE).
  const registered = await request.post(String(server.registration_endpoint), {
    data: {
      client_name: "Claude Code",
      redirect_uris: [CALLBACK],
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      scope: "configure offline_access",
    },
  });
  expect(registered.status(), await registered.text()).toBeLessThan(300);
  const clientId = String((await json(registered)).client_id);

  // 4. The person sees B15, with the organization and what the agent may do, and approves.
  const verifier = randomBytes(32).toString("base64url");
  const pkce = createHash("sha256").update(verifier).digest("base64url");
  const { callback: back } = await authorize(page, String(server.authorization_endpoint), clientId, pkce, app);
  await page.waitForURL(/\/oauth\/consent/);
  await expect(page.getByRole("heading", { name: "Autorizza Claude Code" })).toBeVisible();
  await expect(page.getByLabel("Organizzazione")).toHaveValue(/.+/);
  await expect(page.getByText("Pubblicare modelli o cambiare i listini")).toBeVisible();
  await expect(page.getByText(CALLBACK)).toBeVisible();
  await approve(page);
  const returned = await within(back, page, "the redirect to the agent after approving");
  expect(returned.searchParams.get("state")).toBe("s1");
  const code = returned.searchParams.get("code");
  expect(code).toBeTruthy();

  // 5. The code becomes a token, and the token reaches the configuration tools.
  const tokens = await json(
    await request.post(String(server.token_endpoint), {
      form: {
        grant_type: "authorization_code",
        code: code ?? "",
        redirect_uri: CALLBACK,
        client_id: clientId,
        code_verifier: verifier,
        resource: `${app}/api/mcp`,
      },
    }),
  );
  expect(tokens.access_token).toBeTruthy();
  const tools = await request.post("/api/mcp", {
    data: { jsonrpc: "2.0", id: 2, method: "tools/list" },
    headers: { authorization: `Bearer ${tokens.access_token}`, accept: "application/json, text/event-stream" },
  });
  expect(tools.status(), await tools.text()).toBe(200);
  const names = [...(await tools.text()).matchAll(/"name":"([a-z_]+)"/g)].map((m) => m[1]);
  expect(names).toContain("list_products");
  // `configure` only: the draft tools stay with API keys that carry `models:draft`.
  expect(names).not.toContain("change_draft");

  // 6. A made-up token is refused like no token.
  const fake = await request.post("/api/mcp", {
    data: { jsonrpc: "2.0", id: 3, method: "tools/list" },
    headers: { authorization: "Bearer not-a-real-token", accept: "application/json, text/event-stream" },
  });
  expect(fake.status()).toBe(401);

  // 7. Signed out, the agent's authorization goes through sign-in (the email code) and on to the consent page.
  const fresh = await (await browser.newContext({ locale: "it-IT" })).newPage();
  const second = await authorize(fresh, String(server.authorization_endpoint), clientId, pkce, app);
  await fresh.waitForURL(/\/sign-in\?/);
  const from = serverLog().length;
  await fresh.getByLabel("Email di lavoro").fill(email);
  await fresh.getByRole("button", { name: "Inviami il codice" }).click();
  await fresh.locator("#otp").fill(await codeAfter(from));
  await fresh.getByRole("button", { name: "Verifica", exact: true }).click();
  // Back to the agent with a code: straight away if the session already has the organization the approval is for,
  // otherwise after the consent page once more.
  const consent = fresh.getByRole("button", { name: "Autorizza" });
  const first = await within(
    Promise.race([second.callback.then(() => "callback"), consent.waitFor().then(() => "consent")]),
    fresh,
    "the agent's code or the consent page after signing in",
  );
  if (first === "consent") await approve(fresh);
  const again = await within(second.callback, fresh, "the redirect to the agent after signing in");
  expect(again.searchParams.get("code")).toBeTruthy();

  // The organization's activity register says who authorized which agent. (At the end: right after approving, the
  // page is still on its way to the agent.)
  await page.goto("/it/app/settings/audit");
  await expect(page.getByText("ha autorizzato un agente all’MCP").first()).toBeVisible();
  await expect(page.getByText("Claude Code").first()).toBeVisible();
});
