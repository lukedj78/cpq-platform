import { oauthProvider } from "@better-auth/oauth-provider";
import { passkey } from "@better-auth/passkey";
import { type Env, isProductionDeployment, trustedOrigins } from "@cpq-platform/config";
import type { Db } from "@cpq-platform/db";
import { schema } from "@cpq-platform/db";
import {
  fill,
  InvitationEmail,
  messages,
  RecoverAccessEmail,
  SignInCodeEmail,
  sendEmail,
  senderOf,
  toLocale,
} from "@cpq-platform/email";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin, emailOTP, magicLink, organization } from "better-auth/plugins";
import { and, asc, eq, gt, sql } from "drizzle-orm";
import { type EmailSettings, emailDefaults } from "./mail.ts";
import { agentEvent, memberEvent, recordAgentEvent, recordMemberEvent } from "./member-audit.ts";
import { ac, operatorRoles, platformAc, platformRoles, roles } from "./permissions.ts";
import { openSignUp, type SecuritySettings, securityDefaults } from "./security.ts";

/** The locale of the page that started the flow: next-intl's cookie, then Italian. */
function localeOf(request: Request | undefined) {
  const cookie = request?.headers.get("cookie") ?? "";
  return toLocale(/(?:^|;\s*)NEXT_LOCALE=(\w+)/.exec(cookie)?.[1]);
}

/** The language an organization chose for what it sends (board C9), kept in its metadata: an object or its JSON. */
function organizationLocale(metadata: unknown) {
  try {
    const value = typeof metadata === "string" ? JSON.parse(metadata) : metadata;
    return value?.locale === "it" || value?.locale === "en" ? (value.locale as "it" | "en") : undefined;
  } catch {
    return undefined;
  }
}

/** A sign-in from a browser this person had not used before (board M16). */
export interface NewSignIn {
  email: string;
  /** The name of the organization the session opened in; null for someone in none. */
  organization: string | null;
  how: "code" | "link" | "passkey";
  userAgent: string | null;
  /** Where the request came from, as the platform in front of the app tells it. */
  place: { city: string | null; country: string | null };
  locale: "it" | "en";
  at: Date;
}

/** What auth has to say to the app, which writes the emails. Told after the fact: neither changes the answer. */
export interface AuthNews {
  newSignIn?: (signIn: NewSignIn) => void;
  /** Board M10: someone accepted an invitation to own the organization. */
  ownerJoined?: (organizationId: string, userId: string) => void;
}

/**
 * Passwordless auth (ADR 0013): 6-digit email code and passkeys. Organizations are the tenants
 * (ADR 0005). No email and password, no password reset. `security` is board P22's settings: the instance
 * that answers sign-in requests is built with the saved ones.
 */
export function createAuth(
  db: Db,
  env: Env,
  security: SecuritySettings = securityDefaults,
  mail: EmailSettings = emailDefaults,
  news: AuthNews = {},
) {
  const appUrl = new URL(env.APP_URL);
  // Board P23: the sender, the reply-to address and the language of every email auth sends.
  const sender = { from: senderOf(env, mail), replyTo: mail.replyTo || undefined };
  const languageOf = (request: Request | undefined) =>
    mail.language === "recipient" ? localeOf(request) : mail.language;
  const owners = platformOwnerEmails(env);
  return betterAuth({
    baseURL: env.APP_URL,
    trustedOrigins: trustedOrigins(env),
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    // F2.2.9: sign-in attempts are counted in the database, so every server instance sees the same count. Better Auth
    // turns its rate limit on in production only.
    rateLimit: { storage: "database", modelName: "rateLimit" },
    emailAndPassword: { enabled: false },
    // Board P22: a session lasts the chosen days from sign-in, then the person signs in again.
    session: { expiresIn: security.sessionDays * 24 * 60 * 60, disableSessionRefresh: true },
    hooks: {
      // Board P19: an operator's read-only support access changes nothing through auth either (members,
      // invitations, the profile). Only reading, leaving and ending the access go through.
      before: createAuthMiddleware(async (ctx) => {
        // Support access starts only from the console's service, which records the reason (no HTTP request).
        if (ctx.path === "/admin/impersonate-user" && ctx.request)
          throw new APIError("FORBIDDEN", { message: "support access starts from the console", code: "USE_CONSOLE" });
        // Board P22: an operator with a passkey signs in with it, not with the email code.
        if (security.operatorPasskey && codePaths.has(ctx.path) && typeof ctx.body?.email === "string") {
          if (await operatorWithPasskey(db, ctx.body.email))
            throw new APIError("FORBIDDEN", {
              message: "operators sign in with their passkey",
              code: "PASSKEY_REQUIRED",
            });
        }
        // Board C10: whatever the access, an operator never touches the person's own ways in, name or agents.
        const personal = personalPaths.has(ctx.path);
        if (!personal && (ctx.request?.method !== "POST" || readOnlyAllowed.has(ctx.path))) return;
        const current = await getSessionFromCtx(ctx).catch(() => null);
        const opened = current?.session as { id: string; impersonatedBy?: string | null } | undefined;
        if (!opened?.impersonatedBy) return;
        if (personal)
          throw new APIError("FORBIDDEN", { message: "only the person changes this", code: "PERSONAL_ACCOUNT" });
        if (await isReadOnlyAccess(db, opened.id))
          throw new APIError("FORBIDDEN", { message: "read-only support access", code: "READ_ONLY_ACCESS" });
      }),
      // Boards C7, C29: who invited, changed the role of or removed whom, in the tenant's activity register.
      // Board B15: the agent the person authorized to use the MCP, in the register of the organization it will see.
      after: createAuthMiddleware(async (ctx) => {
        const how = signInPaths[ctx.path];
        const opened = ctx.context.newSession;
        if (how && opened) {
          // Board M16: the browser remembers who signed in on it. Someone it doesn't know, with an account that
          // was already there, hears of the sign-in.
          const cookie = ctx.context.createAuthCookie("known_people", { maxAge: 400 * 24 * 60 * 60 });
          const known = ((await ctx.getSignedCookie(cookie.name, ctx.context.secret)) || "").split(",").filter(Boolean);
          const { id, email, createdAt } = opened.user;
          await ctx.setSignedCookie(
            cookie.name,
            [id, ...known.filter((k) => k !== id)].slice(0, 5).join(","),
            ctx.context.secret,
            cookie.attributes,
          );
          const now = new Date();
          if (!known.includes(id) && now.getTime() - new Date(createdAt).getTime() > 60_000) {
            const session = opened.session as typeof opened.session & { activeOrganizationId?: string | null };
            const [organization] = session.activeOrganizationId
              ? await db
                  .select({ name: schema.organization.name })
                  .from(schema.organization)
                  .where(eq(schema.organization.id, session.activeOrganizationId))
              : [];
            news.newSignIn?.({
              email,
              organization: organization?.name ?? null,
              how,
              userAgent: session.userAgent ?? null,
              place: placeOf(ctx.headers),
              locale: languageOf(ctx.request),
              at: now,
            });
          }
          return;
        }
        const agent = agentEvent(ctx.path, ctx.context.returned, ctx.body);
        if (agent) {
          const current = await getSessionFromCtx(ctx).catch(() => null);
          if (!current) return;
          await recordAgentEvent(db, agent, { ...current.session, userId: current.user.id }).catch((error: unknown) =>
            console.error("[audit] agent authorization not recorded", error),
          );
          return;
        }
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
          // Board P22: who else may get an account depends on the platform's sign-up setting.
          async before(user) {
            const email = user.email.toLowerCase();
            if (owners.has(email)) return { data: { ...user, role: "platform-owner" } };
            if (!openSignUp(security, email) && !(await invited(db, email)))
              throw new APIError("FORBIDDEN", { message: "new accounts need an invitation", code: "SIGN_UP_CLOSED" });
            return undefined;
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
        expiresIn: security.codeMinutes * 60,
        allowedAttempts: security.codeAttempts,
        storeOTP: "hashed",
        disableSignUp: false,
        // Board C10: a new address takes a code from the present one, then a code from the new one.
        changeEmail: { enabled: true, verifyCurrentEmail: true },
        async sendVerificationOTP({ email, otp, type }, ctx) {
          const locale = languageOf(ctx?.request);
          const purpose = type === "sign-in" ? "signInCode" : "emailCode";
          const subject = fill(messages[locale][purpose].subject, { code: otp });
          const result = await sendEmail(
            env,
            { to: email, subject, tag: type === "sign-in" ? "sign-in-code" : "email-code", ...sender },
            (originalTo) => SignInCodeEmail({ purpose, code: otp, locale, minutes: security.codeMinutes, originalTo }),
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
      // Board B9: who lost their passkey gets a link by email, for an account that exists. The answer is the same when
      // it doesn't. The link opens a page whose button uses it, so a mail scanner that follows links doesn't.
      magicLink({
        expiresIn: security.codeMinutes * 60,
        storeToken: "hashed",
        disableSignUp: true,
        async sendMagicLink({ email, token }, ctx) {
          const [account] = await db
            .select({ id: schema.user.id })
            .from(schema.user)
            .where(eq(schema.user.email, email.trim().toLowerCase()))
            .limit(1);
          if (!account) return;
          const locale = languageOf(ctx?.request);
          // After the #, so opening the page sends the link's secret nowhere: it leaves the browser once, when used.
          const url = `${env.APP_URL}/${locale}/sign-in/recover/open#${token}`;
          const result = await sendEmail(
            env,
            { to: email, subject: messages[locale].recoverAccess.subject, tag: "recover-access", ...sender },
            (originalTo) => RecoverAccessEmail({ url, locale, minutes: security.codeMinutes, originalTo }),
          );
          if (result.ok) return;
          // Locally, without Resend, print the link so recovery still works. Never in a deployment.
          if (!env.VERCEL_ENV && !isProductionDeployment(env))
            console.info(`[auth] recovery link (email not sent: ${result.error}): ${url}`);
          // Not thrown: a refusal only for addresses with an account would say which ones have one.
          else console.error(`[auth] recovery email failed: ${result.error}`);
        },
      }),
      passkey({ rpID: appUrl.hostname, rpName: "CPQ Platform", origin: appUrl.origin }),
      organization({
        ac,
        roles,
        creatorRole: "owner",
        invitationExpiresIn: security.inviteDays * 24 * 60 * 60,
        organizationHooks: {
          async afterAcceptInvitation({ member, organization }) {
            if (member.role.split(",").includes("owner")) news.ownerJoined?.(organization.id, member.userId);
          },
          // Board C9: an address an organization had before keeps leading to it, so nobody else takes it.
          async beforeCreateOrganization({ organization: { slug } }) {
            const [taken] = await db
              .select({ slug: schema.organizationSlugs.slug })
              .from(schema.organizationSlugs)
              .where(eq(schema.organizationSlugs.slug, slug ?? ""));
            if (taken)
              throw new APIError("BAD_REQUEST", {
                message: "Organization already exists",
                code: "ORGANIZATION_ALREADY_EXISTS",
              });
          },
          // Its data change in Settings > Organization, which checks them and keeps the old address.
          async beforeUpdateOrganization() {
            throw new APIError("FORBIDDEN", { message: "change it in the settings", code: "USE_SETTINGS" });
          },
        },
        async sendInvitationEmail(data, request) {
          // The organization's own language (board C9) before the one of who sends it.
          const locale = organizationLocale(data.organization.metadata) ?? languageOf(request);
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
            { to: data.email, subject: fill(t.subject, values), tag: "invitation", ...sender },
            (originalTo) => InvitationEmail({ ...values, url, days: security.inviteDays, locale, originalTo }),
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
        // Board P22: support access lasts at most the chosen minutes (the console's service sets each one's end).
        impersonationSessionDuration: security.supportMinutes * 60,
      }),
      // ADR 0019 decision 5, board B15: a person's own agent (Claude Code, Codex) reaches the MCP with OAuth 2.1.
      // The agent registers itself, the person signs in, picks the organization and approves on /oauth/consent;
      // the token carries that organization (the consent's reference) and the one scope `configure`.
      oauthProvider({
        loginPage: "/sign-in",
        consentPage: "/oauth/consent",
        scopes: [...MCP_SCOPES],
        requireOpenId: false,
        disableJwtPlugin: true,
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        clientRegistrationDefaultScopes: [...MCP_SCOPES],
        clientRegistrationAllowedScopes: [...MCP_SCOPES],
        // An agent on the person's computer comes back to a local address (http://127.0.0.1:…): a native client.
        clientRegistrationDefaultApplicationType: "infer",
        accessTokenExpiresIn: 60 * 60,
        // The one resource tokens are for: the MCP server. A registered agent is linked to it.
        resources: [`${appUrl.origin}/api/mcp`],
        clientRegistrationDefaultResources: [`${appUrl.origin}/api/mcp`],
        clientRegistrationAllowedResources: [`${appUrl.origin}/api/mcp`],
        postLogin: {
          page: "/oauth/consent",
          shouldRedirect: () => false,
          consentReferenceId: ({ session }) =>
            (session as { activeOrganizationId?: string | null }).activeOrganizationId ?? undefined,
        },
      }),
      nextCookies(), // keep it last
    ],
  });
}

/** The scopes an agent may ask for through OAuth: `configure` (as an API key's), and refresh tokens. */
export const MCP_SCOPES = ["configure", "offline_access"] as const;

/** What a read-only support session may still post to auth: leave, end the access, switch tenant. */
const readOnlyAllowed = new Set(["/sign-out", "/admin/stop-impersonating", "/organization/set-active"]);

/** What only the person changes, never an operator inside their account: it would outlast the support access. */
const personalPaths = new Set([
  "/update-user",
  "/revoke-session",
  "/revoke-sessions",
  "/revoke-other-sessions",
  "/email-otp/request-email-change",
  "/email-otp/change-email",
  "/passkey/generate-register-options",
  "/passkey/verify-registration",
  "/passkey/update-passkey",
  "/passkey/delete-passkey",
  "/oauth2/consent",
]);

/** The requests that open a session, and what the person signed in with. */
const signInPaths: Partial<Record<string, NewSignIn["how"]>> = {
  "/sign-in/email-otp": "code",
  "/magic-link/verify": "link",
  "/passkey/verify-authentication": "passkey",
};

/** The city and the country Vercel reads from the address of a request; the city arrives URL-encoded. */
function placeOf(headers: Headers | undefined): NewSignIn["place"] {
  const country = headers?.get("x-vercel-ip-country") || null;
  const raw = headers?.get("x-vercel-ip-city") || null;
  try {
    return { city: raw && decodeURIComponent(raw), country };
  } catch {
    return { city: null, country };
  }
}

/** The requests that sign in with an email, a code or a link (board P22's passkey rule). */
const codePaths = new Set(["/email-otp/send-verification-otp", "/sign-in/email-otp", "/sign-in/magic-link"]);

/** Whether the email belongs to a platform operator who has registered a passkey. */
async function operatorWithPasskey(db: Db, email: string): Promise<boolean> {
  const [u] = await db
    .select({ id: schema.user.id, role: schema.user.role })
    .from(schema.user)
    .where(eq(schema.user.email, email.trim().toLowerCase()))
    .limit(1);
  if (!u || !(u.role ?? "").split(",").some((r) => (operatorRoles as readonly string[]).includes(r))) return false;
  const [key] = await db
    .select({ id: schema.passkey.id })
    .from(schema.passkey)
    .where(eq(schema.passkey.userId, u.id))
    .limit(1);
  return Boolean(key);
}

/** Whether a tenant has a pending, unexpired invitation for this email. */
async function invited(db: Db, email: string): Promise<boolean> {
  const [row] = await db
    .select({ id: schema.invitation.id })
    .from(schema.invitation)
    .where(
      and(
        sql`lower(${schema.invitation.email}) = ${email}`,
        eq(schema.invitation.status, "pending"),
        gt(schema.invitation.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return Boolean(row);
}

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
