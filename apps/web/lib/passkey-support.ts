import { useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

/** Z11: a browser without WebAuthn (very old, some private modes) has no passkeys. The server assumes support. */
export function usePasskeySupport() {
  return useSyncExternalStore(
    noSubscribe,
    () => typeof window.PublicKeyCredential === "function",
    () => true,
  );
}
