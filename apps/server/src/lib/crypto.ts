/** Web Crypto helpers shared across the app. Nothing here knows about storage or domain rules. */

const BASE64_CHUNK_SIZE = 0x8000;
const AES_GCM_NONCE_BYTES = 12;

export function decodeBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

// Chunked so spreading bytes into fromCharCode never overflows the call stack.
export function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += BASE64_CHUNK_SIZE) {
    binary += String.fromCharCode(...bytes.subarray(index, index + BASE64_CHUNK_SIZE));
  }
  return btoa(binary);
}

export function encodeBase64Url(bytes: Uint8Array): string {
  return encodeBase64(bytes).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  return decodeBase64(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
}

export function encodeHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function randomBytes(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

export async function sha256(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

/** Compares in time independent of where the inputs differ (lengths are not secret). */
export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;

  let difference = 0;
  for (let index = 0; index < a.length; index += 1) {
    difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return difference === 0;
}

export interface SealedBox {
  ciphertext: Uint8Array;
  nonce: Uint8Array;
}

/** Imports a raw 256-bit AES-GCM key; throws if it is not exactly 32 bytes. */
export function importAesGcmKey(rawKey: Uint8Array): Promise<CryptoKey> {
  if (rawKey.byteLength !== 32) {
    throw new TypeError("AES-256-GCM keys must be 32 bytes.");
  }
  return crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["encrypt", "decrypt"]);
}

/** AES-GCM with a fresh random 96-bit nonce per call; the tag authenticates the ciphertext. */
export async function seal(key: CryptoKey, plaintext: Uint8Array): Promise<SealedBox> {
  const nonce = randomBytes(AES_GCM_NONCE_BYTES);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, plaintext);
  return { ciphertext: new Uint8Array(ciphertext), nonce };
}

/** Rejects if the ciphertext was tampered with or the key does not match. */
export async function open(key: CryptoKey, box: SealedBox): Promise<Uint8Array> {
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: box.nonce },
    key,
    box.ciphertext,
  );
  return new Uint8Array(plaintext);
}
