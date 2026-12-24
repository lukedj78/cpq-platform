import { z } from "zod";

/**
 * Environment variables shared by every app and package. Parse once at startup; never read
 * process.env elsewhere. Server-only values: none of these may reach the browser.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /** Vercel sets it to production, preview or development. Absent locally. */
  VERCEL_ENV: z.enum(["production", "preview", "development"]).optional(),
  /** Vercel system variables, hostnames without protocol: the branch alias and this deployment. */
  VERCEL_BRANCH_URL: z.string().optional(),
  VERCEL_URL: z.string().optional(),
  /** Application role (NOSUPERUSER NOBYPASSRLS), never the database owner. ADR 0005. */
  DATABASE_URL: z.string().url().optional(),
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
  /** Public origin of the app, e.g. https://app.example.com. Also the passkey relying party. */
  APP_URL: z.string().url().default("http://localhost:3000"),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("CPQ Platform <onboarding@resend.dev>"),
  /**
   * Outside production every email goes here instead of to the real recipient (ADR 0014).
   * Set it in .env.local or in the Vercel environment; never commit an address.
   */
  EMAIL_DEV_REDIRECT_TO: z.string().email().optional(),
  /** Platform owners (console, F2.12), comma-separated emails. Promoted at sign-up or next sign-in. */
  PLATFORM_OWNER_EMAILS: z.string().optional(),
  /** Vercel Cron sends it as a bearer token; the webhook dispatcher (/api/cron/webhooks) refuses any other call. */
  CRON_SECRET: z.string().min(16).optional(),
  /** Encrypts each organization's AI provider key (BYOK, C14): 32 bytes in base64. Never in the database. */
  EVE_KEYS_SECRET: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

export function readEnv(source: Record<string, string | undefined> = process.env): Env {
  return envSchema.parse({ ...source, APP_URL: source.APP_URL || previewUrl(source) });
}

/** Each preview has its own address, so APP_URL is not set there: it is the branch alias. */
function previewUrl(source: Record<string, string | undefined>): string | undefined {
  const host = source.VERCEL_BRANCH_URL || source.VERCEL_URL;
  return source.VERCEL_ENV === "preview" && host ? `https://${host}` : undefined;
}

/** Origins allowed to call the auth API. A preview also answers on its per-deployment address. */
export function trustedOrigins(env: Env): string[] {
  const origins = [new URL(env.APP_URL).origin];
  if (env.VERCEL_ENV === "preview" && env.VERCEL_URL) origins.push(`https://${env.VERCEL_URL}`);
  return [...new Set(origins)];
}

/** Production means the production deployment: previews run with NODE_ENV=production too. */
export function isProductionDeployment(env: Env): boolean {
  return env.VERCEL_ENV ? env.VERCEL_ENV === "production" : env.NODE_ENV === "production";
}
