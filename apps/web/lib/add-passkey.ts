import { authClient } from "@cpq-platform/auth/client";
import { device } from "@/lib/user-agent";

/** Creates a passkey named after this device. `cancelled`: the person closed the browser's window, not a failure. */
export async function addPasskey(): Promise<"added" | "cancelled" | "signInAgain" | "failed"> {
  const { system, browser } = device(navigator.userAgent);
  const r = await authClient.passkey.addPasskey({ name: system === "macOS" ? "Mac" : system || browser });
  if (!r?.error) return "added";
  const code = "code" in r.error ? r.error.code : undefined;
  if (code === "ERROR_CEREMONY_ABORTED" || code === "AUTH_CANCELLED") return "cancelled";
  return code === "SESSION_NOT_FRESH" ? "signInAgain" : "failed";
}
