import { ConsoleFrame } from "@/components/platform/console-frame";
import { initials } from "@/lib/initials";
import { getPlatformContext } from "@/lib/server/platform";

/** Server-side gate for the platform console (F2.12): a platform role, or a 404. */
export default async function PlatformLayout({ children }: LayoutProps<"/[locale]/platform">) {
  const operator = await getPlatformContext();
  const name = operator.name || operator.email;
  return <ConsoleFrame user={{ name, email: operator.email, initials: initials(name) }}>{children}</ConsoleFrame>;
}
