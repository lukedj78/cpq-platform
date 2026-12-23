import { schema } from "@cpq-platform/db";
import { asc, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthHeading } from "@/components/auth/auth-heading";
import { AuthShell } from "@/components/auth/auth-shell";
import { getAuth } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { Consent, Invalid } from "./_components/consent";

/**
 * Board B15 (ADR 0019 decision 5): an agent such as Claude Code asks to use the MCP for the person. Better Auth's
 * OAuth provider sends here, after sign-in, with the agent's signed request in the query; the person picks the
 * organization the agent will see and approves. Er: the request is not valid (expired, unknown agent).
 */
export default async function ConsentPage({ params, searchParams }: PageProps<"/[locale]/oauth/consent">) {
  const requestHeaders = await headers(); // first: makes the route dynamic before the database is touched
  const { locale } = await params;
  const query = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const t = await getTranslations("OAuthConsent");
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });
  const search = new URLSearchParams(
    Object.entries(query).flatMap(([k, v]) => (v === undefined ? [] : [[k, one(v) ?? ""]])),
  ).toString();
  if (!session) redirect(`/${locale}/sign-in?${search}`);

  const clientId = one(query.client_id);
  const client = clientId
    ? await auth.api.getOAuthClientPublic({ query: { client_id: clientId }, headers: requestHeaders }).catch(() => null)
    : null;
  if (!client || !one(query.sig))
    return (
      <AuthShell>
        <Invalid href={`/${locale}/app`} />
      </AuthShell>
    );

  const organizations = await getDb()
    .select({ id: schema.organization.id, name: schema.organization.name })
    .from(schema.member)
    .innerJoin(schema.organization, eq(schema.organization.id, schema.member.organizationId))
    .where(eq(schema.member.userId, session.user.id))
    .orderBy(asc(schema.member.createdAt));
  const active = (session.session as { activeOrganizationId?: string | null }).activeOrganizationId;
  const agent = client.client_name ?? clientId ?? "";
  return (
    <AuthShell>
      <Consent
        heading={
          <AuthHeading
            title={t("title", { agent })}
            description={t("description", { agent, email: session.user.email })}
          />
        }
        agent={agent}
        organizations={organizations}
        initial={organizations.some((o) => o.id === active) ? (active ?? "") : (organizations[0]?.id ?? "")}
        redirectUri={one(query.redirect_uri) ?? null}
      />
    </AuthShell>
  );
}
