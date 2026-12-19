import { z } from "zod";

/**
 * Environment variables shared by every app and package. Parse once at startup; never read
 * process.env elsewhere. Server-only values: none of these may reach the browser.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /** Vercel sets it to production, preview or development. Absent locally. */
  VERCEL_ENV: z.enum(["production", "preview", "development"]).optional(),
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
});

export type Env = z.infer<typeof envSchema>;

export function readEnv(source: Record<string, string | undefined> = process.env): Env {
  return envSchema.parse(source);
}

/** Production means the production deployment: previews run with NODE_ENV=production too. */
export function isProductionDeployment(env: Env): boolean {
  return env.VERCEL_ENV ? env.VERCEL_ENV === "production" : env.NODE_ENV === "production";
}
