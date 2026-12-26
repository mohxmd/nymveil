import { encodeBase64Url, encodeHex, randomBytes, sha256 } from "#lib/crypto";

const KEY_BYTES = 32;
const ENCODED_LENGTH = 43;

/** The prefix makes a key recognizable in logs and to secret scanners. */
export function createSecretKey(prefix: string): string {
  return `${prefix}${encodeBase64Url(randomBytes(KEY_BYTES))}`;
}

export function isSecretKey(prefix: string, value: string): boolean {
  return value.startsWith(prefix) && value.length === prefix.length + ENCODED_LENGTH;
}

// 256 random bits, so a fast unsalted hash is enough: there is nothing to brute-force.
export async function hashSecretKey(key: string): Promise<string> {
  return encodeHex(await sha256(key));
}
