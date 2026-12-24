import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { AuthShell } from "@/components/auth/auth-shell";
import { redirect } from "@/i18n/navigation";
import { safeNext } from "@/lib/safe-next";
import { getAuth } from "@/lib/server/auth";
import { getImpersonation } from "@/lib/server/context";
import { CreatePasskey } from "./_components/create-passkey";

/**
 * Board B8: a passkey for next time, offered after the first sign-in's steps and after a recovery (`recovered`), when
 * the account's passkeys may be on a device the person no longer has. Who already has one goes straight on.
 */
export default async function PasskeyPage({ searchParams }: PageProps<"/[locale]/onboarding/passkey">) {
  const requestHeaders = await headers();
  const [{ next, recovered }, locale] = await Promise.all([searchParams, getLocale()]);
  const target = safeNext(typeof next === "string" ? next : undefined);
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return redirect({ href: "/sign-in", locale });
  // An operator in someone's account never adds a way into it.
  if (await getImpersonation()) return redirect({ href: target, locale });
  if (!recovered && (await auth.api.listPasskeys({ headers: requestHeaders })).length)
    return redirect({ href: target, locale });
  return (
    <AuthShell>
      <CreatePasskey next={target} />
    </AuthShell>
  );
}
