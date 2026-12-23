import { encodeBase64 } from "#lib/crypto";
import { collectBytes, readableStreamToAsyncIterable, StreamLimitError } from "#lib/streams";
import { safeFetch } from "@nymveil/notifications";

const MAX_IMAGES = 40;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 10_000;

// SVG is excluded: it can carry script.
const IMAGE_TYPES = new Set([
  "image/png",
  "image/gif",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/bmp",
]);

/**
 * Downloads images a sender linked to and returns them as `data:` URLs by address, leaving out
 * any that fail or go over the limits. The sender sees this server, not the reader.
 */
export async function fetchRemoteImages(urls: string[]): Promise<Map<string, string>> {
  const images = new Map<string, string>();
  let remaining = MAX_TOTAL_BYTES;

  async function* spendTotal(chunks: AsyncIterable<Uint8Array>) {
    for await (const chunk of chunks) {
      remaining -= chunk.byteLength;
      if (remaining < 0) throw new StreamLimitError(MAX_TOTAL_BYTES);
      yield chunk;
    }
  }

  async function load(url: string) {
    const response = await safeFetch(url, {
      headers: { accept: "image/*", "user-agent": "Mozilla/5.0" },
      followRedirects: true,
      crossOriginRedirects: true,
      timeoutMs: TIMEOUT_MS,
    });

    try {
      const type = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
      if (!response.ok || !response.body || !IMAGE_TYPES.has(type)) return;

      const chunks = spendTotal(readableStreamToAsyncIterable(response.body));
      const bytes = await collectBytes(chunks, MAX_IMAGE_BYTES);
      images.set(url, `data:${type};base64,${encodeBase64(bytes)}`);
    } finally {
      // Workers allows few open connections, so an unread body would hold up the others.
      await response.body?.cancel();
    }
  }

  // Failures are expected and stay silent: the addresses can identify the reader, so never log them.
  await Promise.allSettled([...new Set(urls)].slice(0, MAX_IMAGES).map(load));
  return images;
}
