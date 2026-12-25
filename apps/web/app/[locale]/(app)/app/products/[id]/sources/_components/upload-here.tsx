"use client";

import { useRouter } from "@/i18n/navigation";
import { UploadDocumentsDialog } from "./upload-documents";

/** Board F2 over another page of the product (the editor, ?upload): closing it goes back to that page. */
export function UploadDocumentsHere({
  here,
  ...props
}: { here: string } & Omit<Parameters<typeof UploadDocumentsDialog>[0], "open" | "onClose">) {
  const router = useRouter();
  return <UploadDocumentsDialog open {...props} onClose={() => router.replace(here)} />;
}
