/** Web Crypto helpers shared across the app. Nothing here knows about storage or domain rules. */

const BASE64_CHUNK_SIZE = 0x8000;
const AES_GCM_NONCE_BYTES = 12;

/** Bytes backed by a plain ArrayBuffer, which is what Web Crypto accepts as input. */
export type Bytes = Uint8Array<ArrayBuffer>;

export function decodeBase64(value: string): Bytes {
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

export function decodeBase64Url(value: string): Bytes {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  return decodeBase64(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
}

export function encodeHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function encodeUtf8(value: string): Bytes {
  // Copied because some runtime typings declare TextEncoder output as ArrayBufferLike-backed.
  return new Uint8Array(new TextEncoder().encode(value));
}

export function randomBytes(length: number): Bytes {
  return crypto.getRandomValues(new Uint8Array(length));
}

export async function sha256(value: string): Promise<Bytes> {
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
  ciphertext: Bytes;
  nonce: Bytes;
}

/** Imports a raw 256-bit AES-GCM key; throws if it is not exactly 32 bytes. */
export function importAesGcmKey(rawKey: Bytes): Promise<CryptoKey> {
  if (rawKey.byteLength !== 32) {
    throw new TypeError("AES-256-GCM keys must be 32 bytes.");
  }
  return crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["encrypt", "decrypt"]);
}

/**
 * Imports a base64 AES-256 key on first use and caches it. A missing or invalid key
 * rejects with `unavailable()` and is retried next call, so it only breaks the
 * features that need it, not the whole Worker.
 */
export function lazyAesGcmKey(
  encodedKey: string | undefined,
  unavailable: () => Error,
): () => Promise<CryptoKey> {
  let key: Promise<CryptoKey> | undefined;
  return () => {
    key ??= (async () => importAesGcmKey(decodeBase64(encodedKey ?? "")))().catch(() => {
      key = undefined;
      throw unavailable();
    });
    return key;
  };
}

/** AES-GCM with a fresh random 96-bit nonce per call; the tag authenticates the ciphertext. */
export async function seal(key: CryptoKey, plaintext: Bytes): Promise<SealedBox> {
  const nonce = randomBytes(AES_GCM_NONCE_BYTES);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, plaintext);
  return { ciphertext: new Uint8Array(ciphertext), nonce };
}

/** Packs a sealed box as `nonce || ciphertext`, for storing it as one blob. */
export function packSealedBox(box: SealedBox): Bytes {
  const bytes = new Uint8Array(box.nonce.byteLength + box.ciphertext.byteLength);
  bytes.set(box.nonce);
  bytes.set(box.ciphertext, box.nonce.byteLength);
  return bytes;
}

export function unpackSealedBox(bytes: Bytes): SealedBox {
  if (bytes.byteLength <= AES_GCM_NONCE_BYTES) {
    throw new TypeError("Sealed data is too short.");
  }
  return {
    nonce: bytes.slice(0, AES_GCM_NONCE_BYTES),
    ciphertext: bytes.slice(AES_GCM_NONCE_BYTES),
  };
}

/** Rejects if the ciphertext was tampered with or the key does not match. */
export async function open(key: CryptoKey, box: SealedBox): Promise<Bytes> {
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: box.nonce },
    key,
    box.ciphertext,
  );
  return new Uint8Array(plaintext);
}
