/**
 * Standard Webhooks signatures (https://www.standardwebhooks.com): an HMAC-SHA256 of
 * `id.timestamp.body` keyed by a `whsec_` secret. Receivers can verify with any
 * Standard Webhooks library, or with `verifyWebhook` below.
 */

const SECRET_PREFIX = "whsec_";
const SIGNATURE_VERSION = "v1";
const DEFAULT_TOLERANCE_SECONDS = 5 * 60;

export interface WebhookSignatureInput {
  secret: string;
  id: string;
  /** Unix seconds. */
  timestamp: number;
  body: string;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function secretBytes(secret: string): Uint8Array<ArrayBuffer> {
  if (!secret.startsWith(SECRET_PREFIX)) {
    throw new TypeError(`Webhook secrets must start with "${SECRET_PREFIX}".`);
  }
  return fromBase64(secret.slice(SECRET_PREFIX.length));
}

/** A new `whsec_` secret holding 32 random bytes. */
export function generateWebhookSecret(): string {
  return SECRET_PREFIX + toBase64(crypto.getRandomValues(new Uint8Array(32)));
}

/** The `webhook-signature` header value. */
export async function signWebhook({
  secret,
  id,
  timestamp,
  body,
}: WebhookSignatureInput): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    secretBytes(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${id}.${timestamp}.${body}`),
  );
  return `${SIGNATURE_VERSION},${toBase64(new Uint8Array(signed))}`;
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

/**
 * Checks the three Standard Webhooks headers against the raw body. Rejects stale
 * timestamps to limit replays; receivers should also drop repeated `webhook-id`s.
 */
export async function verifyWebhook(
  secret: string,
  headers: Headers,
  body: string,
  options: { now?: Date; toleranceSeconds?: number } = {},
): Promise<boolean> {
  const id = headers.get("webhook-id");
  const timestamp = Number(headers.get("webhook-timestamp"));
  const signatures = headers.get("webhook-signature");
  if (!id || !Number.isSafeInteger(timestamp) || !signatures) return false;

  const now = Math.floor((options.now ?? new Date()).getTime() / 1000);
  if (Math.abs(now - timestamp) > (options.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS)) {
    return false;
  }

  const expected = await signWebhook({ secret, id, timestamp, body });
  // The header may list several space-separated signatures during a secret rotation.
  return signatures.split(" ").some((candidate) => constantTimeEqual(candidate, expected));
}
