import { LegalPage, legalMetadata } from "@/components/site/legal-page";

export const generateMetadata = ({ params }: PageProps<"/[locale]/legal/cookies">) => legalMetadata(params, "cookies");

export default function CookiesPage({ params }: PageProps<"/[locale]/legal/cookies">) {
  return <LegalPage params={params} doc="cookies" />;
}
