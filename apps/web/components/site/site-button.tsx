import { Button, type ButtonProps } from "@cpq-platform/ui/components/button";
import { Link } from "@/i18n/navigation";

/** A link of the public site drawn as a button. */
export function SiteButton({ href, onNavigate, ...props }: ButtonProps & { href: string; onNavigate?: () => void }) {
  return <Button {...props} render={<Link href={href} onClick={onNavigate} />} />;
}
