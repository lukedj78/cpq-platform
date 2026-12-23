import { can, configuratorService, type SectorView, tenantStanding } from "@cpq-platform/services";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthHeading } from "@/components/auth/auth-heading";
import { AuthShell } from "@/components/auth/auth-shell";
import { redirect } from "@/i18n/navigation";
import { getAuth } from "@/lib/server/auth";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { PackChooser, SetupSteps } from "./_components/pack-chooser";

const words = (s: string) =>
  new Set(
    s
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 3),
  );

/**
 * The pack the console chose for the tenant (board P3) first, else the one the company's name points to ("Aurora Tende e Pergole" → Tende e pergole), so it is the one
 * chosen as the page opens; the rest by name.
 */
function byCompanyName(sectors: SectorView[], company: string, chosen: string | null): SectorView[] {
  const named = words(company);
  const score = (s: SectorView) => (s.id === chosen ? 100 : [...words(s.name)].filter((w) => named.has(w)).length);
  return [...sectors].sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name, "it"));
}

/** Board B11: the new organization picks the Industry Pack its first configurator starts from. */
export default async function OnboardingPackPage() {
  const requestHeaders = await headers();
  const ctx = await getServiceContext();
  const [t, locale] = await Promise.all([getTranslations("Onboarding.pack"), getLocale()]);
  // Only someone who can build products chooses, and only once: an organization with a configurator is set up.
  if (!can(ctx, "model:edit")) return redirect({ href: "/app", locale });
  const [sectors, lines, organization, standing] = await Promise.all([
    configuratorService.sectors(getDb(), ctx),
    configuratorService.list(getDb(), ctx),
    getAuth().api.getFullOrganization({ headers: requestHeaders }),
    tenantStanding(getDb(), ctx.organizationId),
  ]);
  if (lines.length) return redirect({ href: "/app/configurators", locale });
  return (
    <AuthShell>
      <SetupSteps current={1} />
      <AuthHeading title={t("title")} description={t("description")} />
      <PackChooser
        sectors={byCompanyName(sectors, organization?.name ?? "", standing.packId).map(
          ({ id, name, templates, tables, rules }) => ({
            id,
            name,
            templates,
            tables,
            rules,
          }),
        )}
      />
    </AuthShell>
  );
}
