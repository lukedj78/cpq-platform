import { LegalPage, legalMetadata } from "@/components/site/legal-page";

export const generateMetadata = ({ params }: PageProps<"/[locale]/legal/privacy">) => legalMetadata(params, "privacy");

export default function PrivacyPage({ params }: PageProps<"/[locale]/legal/privacy">) {
  return <LegalPage params={params} doc="privacy" />;
}
