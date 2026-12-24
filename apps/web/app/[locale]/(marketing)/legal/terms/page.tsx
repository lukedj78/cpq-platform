import { LegalPage, legalMetadata } from "@/components/site/legal-page";

export const generateMetadata = ({ params }: PageProps<"/[locale]/legal/terms">) => legalMetadata(params, "terms");

export default function TermsPage({ params }: PageProps<"/[locale]/legal/terms">) {
  return <LegalPage params={params} doc="terms" />;
}
