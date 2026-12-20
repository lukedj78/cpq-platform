import { ConsoleFrame } from "@/components/platform/console-frame";
import { initials } from "@/lib/initials";
import { getPlatformContext } from "@/lib/server/platform";

/** Server-side gate for the platform console (F2.12): a platform role, or a 404. */
export default async function PlatformLayout({ children }: LayoutProps<"/[locale]/platform">) {
  const operator = await getPlatformContext();
  // A name the person never gave is their email at sign-up: the menu then shows the email once.
  const name = operator.name && operator.name !== operator.email ? operator.name : "";
  const role = (operator.role ?? "").split(",")[0]?.trim() ?? "";
  return (
    <ConsoleFrame
      user={{ name, email: operator.email, initials: initials(name || operator.email.split("@")[0] || ""), role }}
    >
      {children}
    </ConsoleFrame>
  );
}
