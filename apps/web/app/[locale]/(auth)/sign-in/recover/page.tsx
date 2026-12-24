import { AuthShell } from "@/components/auth/auth-shell";
import { RecoverForm } from "./_components/recover-form";

/** Board B9: a lost passkey or a new device: a link by email to get back in. */
export default function RecoverPage() {
  return (
    <AuthShell>
      <RecoverForm />
    </AuthShell>
  );
}
