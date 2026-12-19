import { AuthShell } from "@/components/auth/auth-shell";
import { SignInForm } from "./_components/sign-in-form";

/** Wireframes B1 (sign in: passkey, or an email code) and B3 (the code). */
export default async function SignInPage({ searchParams }: PageProps<"/[locale]/sign-in">) {
  const { next } = await searchParams;
  return (
    <AuthShell>
      <SignInForm next={typeof next === "string" ? next : undefined} />
    </AuthShell>
  );
}
