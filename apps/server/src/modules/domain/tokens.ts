import {
  decodeBase64Url,
  encodeBase64Url,
  randomBytes,
  sha256,
  timingSafeEqual,
} from "../../lib/crypto";

/**
 * DNS ownership challenge tokens. The plaintext is shown to the owner once;
 * only its SHA-256 hash is stored.
 */
export function generateDomainToken(): string {
  return encodeBase64Url(randomBytes(32));
}

export async function hashDomainToken(value: string): Promise<string> {
  return encodeBase64Url(await sha256(value));
}

export async function verifyDomainToken(value: string, expectedHash: string): Promise<boolean> {
  try {
    return timingSafeEqual(await sha256(value), decodeBase64Url(expectedHash));
  } catch {
    // A corrupt stored hash is treated as a mismatch, never as an error.
    return false;
  }
}
