import { getAuthenticatorName, sessionSource } from "@cpq-platform/auth";
import { profileService } from "@cpq-platform/services";
import { getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { initials } from "@/lib/initials";
import { getImpersonation, getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { ProfileForm } from "./_components/profile-form";

/** Wireframe C10: the person's name, language and theme, and how they get in. For everybody in the organization. */
export default async function ProfilePage() {
  const ctx = await getServiceContext();
  const [t, profile, support] = await Promise.all([
    getTranslations("Profile"),
    profileService.read(getDb(), ctx),
    getImpersonation(),
  ]);
  const devices = profile.sessions.map((s) => sessionSource(s).device ?? t("browser"));
  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <FramePage crumb={t("title")} title={t("title")} back="/app" />
      <ProfileForm
        name={profile.name}
        email={profile.email}
        initials={initials(profile.name || profile.email)}
        role={ctx.role}
        passkeys={profile.passkeys.map((p) => p.name || getAuthenticatorName(p.aaguid) || t("passkeyUnnamed"))}
        sessions={{ count: devices.length, devices: [...new Set(devices)] }}
        support={support !== null}
      />
    </main>
  );
}
