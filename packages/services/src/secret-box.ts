/**
 * Secrets an organization hands us (an AI provider's key, BYOK), encrypted before they reach the database:
 * AES-256-GCM with a 32-byte key from EVE_KEYS_SECRET, which lives only in the server's environment. Each box is
 * bound to what it belongs to (the additional data, e.g. the organization and the provider), so a ciphertext copied
 * to another organization's row does not open. The leading version lets the key or the scheme change later.
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { ServiceError } from "./context.ts";

const VERSION = "v1";

/** The 32-byte key, from base64 (openssl rand -base64 32). Missing or malformed: secrets cannot be kept. */
export function boxKey(secret: string | undefined): Buffer {
  const key = secret ? Buffer.from(secret, "base64") : Buffer.alloc(0);
  if (key.length !== 32) throw new ServiceError("invalid", "EVE_KEYS_SECRET must be 32 bytes in base64");
  return key;
}

export function seal(key: Buffer, plain: string, boundTo: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
  cipher.setAAD(Buffer.from(boundTo, "utf8"));
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [VERSION, iv, cipher.getAuthTag(), body]
    .map((p) => (typeof p === "string" ? p : p.toString("base64url")))
    .join(".");
}

/** The plain secret, or null when the box was made for something else, with another key, or was altered. */
export function open(key: Buffer, box: string, boundTo: string): string | null {
  const [version, iv, tag, body] = box.split(".");
  if (version !== VERSION || !iv || !tag || body === undefined) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"), { authTagLength: 16 });
    decipher.setAAD(Buffer.from(boundTo, "utf8"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
