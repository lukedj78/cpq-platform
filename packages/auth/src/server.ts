import { passkey } from "@better-auth/passkey";
import { type Env, isProductionDeployment, trustedOrigins } from "@cpq-platform/config";
import type { Db } from "@cpq-platform/db";
import { schema } from "@cpq-platform/db";
import { fill, InvitationEmail, messages, SignInCodeEmail, sendEmail, toLocale } from "@cpq-platform/email";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin, emailOTP, organization } from "better-auth/plugins";
import { asc, eq } from "drizzle-orm";
import { ac, operatorRoles, platformAc, platformRoles, roles } from "./permissions.ts";

/** The locale of the page that started the flow: next-intl's cookie, then Italian. */
function localeOf(request: Request | undefined) {
  const cookie = request?.headers.get("cookie") ?? "";
  return toLocale(/(?:^|;\s*)NEXT_LOCALE=(\w+)/.exec(cookie)?.[1]);
}

/**
 * Passwordless auth (ADR 0013): 6-digit email code and passkeys. Organizations are the tenants
 * (ADR 0005). No email and password, no password reset.
 */
export function createAuth(db: Db, env: Env) {
  const appUrl = new URL(env.APP_URL);
  const owners = platformOwnerEmails(env);
  return betterAuth({
    baseURL: env.APP_URL,
    trustedOrigins: trustedOrigins(env),
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: { enabled: false },
    databaseHooks: {
      user: {
        create: {
          // The first platform owner comes from the environment (PLATFORM_OWNER_EMAILS), never from a request.
          async before(user) {
            return owners.has(user.email.toLowerCase()) ? { data: { ...user, role: "platform-owner" } } : undefined;
          },
        },
      },
      session: {
        create: {
          // A new session starts in the user's first organization, so signing in lands in the app,
          // not on a chooser. Switching organization later is setActive.
          async before(session) {
            const [first] = await db
              .select({ organizationId: schema.member.organizationId })
              .from(schema.member)
              .where(eq(schema.member.userId, session.userId))
              .orderBy(asc(schema.member.createdAt))
              .limit(1);
            if (owners.size > 0) await promotePlatformOwner(db, session.userId, owners);
            return { data: { ...session, activeOrganizationId: first?.organizationId ?? null } };
          },
        },
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 600,
        allowedAttempts: 5,
        storeOTP: "hashed",
        disableSignUp: false,
        async sendVerificationOTP({ email, otp }, ctx) {
          const locale = localeOf(ctx?.request);
          const subject = fill(messages[locale].signInCode.subject, { code: otp });
          const result = await sendEmail(env, { to: email, subject, tag: "sign-in-code" }, (originalTo) =>
            SignInCodeEmail({ code: otp, locale, originalTo }),
          );
          if (!result.ok) {
            // Locally, without Resend, print the code so sign-in still works. Never in a deployment.
            if (!env.VERCEL_ENV && !isProductionDeployment(env)) {
              console.info(`[auth] sign-in code (email not sent: ${result.error}): ${otp}`);
              return;
            }
            throw new Error(`sign-in code email failed: ${result.error}`);
          }
        },
      }),
      passkey({ rpID: appUrl.hostname, rpName: "CPQ Platform", origin: appUrl.origin }),
      organization({
        ac,
        roles,
        creatorRole: "owner",
        invitationExpiresIn: 60 * 60 * 24 * 7,
        async sendInvitationEmail(data, request) {
          const locale = localeOf(request);
          const t = messages[locale].invitation;
          const values = {
            inviter: data.inviter.user.name || data.inviter.user.email,
            organization: data.organization.name,
            role: data.role,
            email: data.email,
          };
          const url = `${env.APP_URL}/${locale}/invite/${data.id}`;
          const result = await sendEmail(
            env,
            { to: data.email, subject: fill(t.subject, values), tag: "invitation" },
            (originalTo) => InvitationEmail({ ...values, url, locale, originalTo }),
          );
          if (!result.ok) {
            // Locally, without Resend, print the link so invitations still work. Never in a deployment.
            if (!env.VERCEL_ENV && !isProductionDeployment(env)) {
              console.info(`[auth] invitation link (email not sent: ${result.error}): ${url}`);
              return;
            }
            throw new Error(`invitation email failed: ${result.error}`);
          }
        },
      }),
      admin({
        ac: platformAc,
        roles: platformRoles,
        defaultRole: "user",
        adminRoles: operatorRoles,
        // Board P22: support access lasts at most an hour.
        impersonationSessionDuration: 60 * 60,
      }),
      nextCookies(), // keep it last
    ],
  });
}

/** Emails that are platform owners, from PLATFORM_OWNER_EMAILS (comma-separated), lower case. */
export function platformOwnerEmails(env: Pick<Env, "PLATFORM_OWNER_EMAILS">): Set<string> {
  return new Set(
    (env.PLATFORM_OWNER_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

/** A user who signed up before their email was listed becomes platform owner at their next sign-in. */
async function promotePlatformOwner(db: Db, userId: string, owners: Set<string>) {
  const [u] = await db
    .select({ email: schema.user.email, role: schema.user.role })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1);
  if (!u || !owners.has(u.email.toLowerCase())) return;
  if ((u.role ?? "").split(",").includes("platform-owner")) return;
  await db.update(schema.user).set({ role: "platform-owner" }).where(eq(schema.user.id, userId));
}

export type Auth = ReturnType<typeof createAuth>;
export type Session = Auth["$Infer"]["Session"];
