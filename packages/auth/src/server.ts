import { passkey } from "@better-auth/passkey";
import { type Env, isProductionDeployment, trustedOrigins } from "@cpq-platform/config";
import type { Db } from "@cpq-platform/db";
import { schema } from "@cpq-platform/db";
import { fill, InvitationEmail, messages, SignInCodeEmail, sendEmail, toLocale } from "@cpq-platform/email";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin, emailOTP, organization } from "better-auth/plugins";
import { and, asc, eq } from "drizzle-orm";
import { memberEvent, recordMemberEvent } from "./member-audit.ts";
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
    hooks: {
      // Board P19: an operator's read-only support access changes nothing through auth either (members,
      // invitations, the profile). Only reading, leaving and ending the access go through.
      before: createAuthMiddleware(async (ctx) => {
        // Support access starts only from the console's service, which records the reason (no HTTP request).
        if (ctx.path === "/admin/impersonate-user" && ctx.request)
          throw new APIError("FORBIDDEN", { message: "support access starts from the console", code: "USE_CONSOLE" });
        if (ctx.request?.method !== "POST" || readOnlyAllowed.has(ctx.path)) return;
        const current = await getSessionFromCtx(ctx).catch(() => null);
        const opened = current?.session as { id: string; impersonatedBy?: string | null } | undefined;
        if (!opened?.impersonatedBy) return;
        if (await isReadOnlyAccess(db, opened.id))
          throw new APIError("FORBIDDEN", { message: "read-only support access", code: "READ_ONLY_ACCESS" });
      }),
      // Boards C7, C29: who invited, changed the role of or removed whom, in the tenant's activity register.
      after: createAuthMiddleware(async (ctx) => {
        const event = memberEvent(ctx.path, ctx.context.returned);
        if (!event) return;
        const current = await getSessionFromCtx(ctx).catch(() => null);
        if (!current) return;
        // The change is already made: a register that fails to write says so in the logs, not to the person.
        await recordMemberEvent(db, event, { ...current.session, userId: current.user.id }).catch((error: unknown) =>
          console.error("[audit] member event not recorded", event.action, error),
        );
      }),
    },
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

/** What a read-only support session may still post to auth: leave, end the access, switch tenant. */
const readOnlyAllowed = new Set(["/sign-out", "/admin/stop-impersonating", "/organization/set-active"]);

/** The support access a session opened as (board P19) is read-only unless recorded as full. */
async function isReadOnlyAccess(db: Db, sessionId: string): Promise<boolean> {
  const [row] = await db
    .select({ details: schema.platformAuditLog.details })
    .from(schema.platformAuditLog)
    .where(
      and(eq(schema.platformAuditLog.sessionId, sessionId), eq(schema.platformAuditLog.action, "impersonation.start")),
    )
    .limit(1);
  return row?.details.mode !== "full";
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
