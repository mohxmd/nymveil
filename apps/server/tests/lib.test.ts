import { describe, expect, test } from "bun:test";

import {
  decodeBase64Url,
  encodeBase64Url,
  importAesGcmKey,
  open,
  randomBytes,
  seal,
  timingSafeEqual,
} from "../src/lib/crypto";
import {
  asyncIterableToReadableStream,
  limitBytes,
  readableStreamToAsyncIterable,
  StreamLimitError,
} from "../src/lib/streams";
import { htmlToText, normalizeText, textToSafeHtml } from "../src/lib/text";

async function* chunks(...sizes: number[]): AsyncIterable<Uint8Array> {
  for (const size of sizes) yield new Uint8Array(size);
}

async function collect<T>(source: AsyncIterable<T>): Promise<T[]> {
  const items: T[] = [];
  for await (const item of source) items.push(item);
  return items;
}

describe("lib/text", () => {
  test("normalizes whitespace and strips control characters", () => {
    expect(normalizeText("  a\r\n\r\n\r\n\r\nb\t\tc\u0000\u0007 ")).toBe("a\n\nb c");
    expect(normalizeText(" \u0000 ")).toBeNull();
    expect(normalizeText(undefined)).toBeNull();
  });

  test("drops scripts, styles and comments and keeps block structure", () => {
    const html = `<style>p{}</style><p>Hello <b>there</b></p><!-- x --><script>alert(1)</script><div>Bye</div>`;
    expect(htmlToText(html)).toBe("Hello there\n\nBye");
  });

  test("treats quoted > inside attributes as part of the tag", () => {
    expect(htmlToText(`<a title="1 > 0">link</a>`)).toBe("link");
  });

  test("keeps a stray < as text", () => {
    expect(htmlToText("1 < 2")).toBe("1 < 2");
  });

  test("escapes text before producing HTML", () => {
    expect(textToSafeHtml(`<img src=x onerror="a">\nok`)).toBe(
      "&lt;img src=x onerror=&quot;a&quot;&gt;<br>ok",
    );
  });
});

describe("lib/streams", () => {
  test("round-trips chunks through ReadableStream and skips empty ones", async () => {
    const stream = asyncIterableToReadableStream(chunks(2, 0, 3));
    const result = await collect(readableStreamToAsyncIterable(stream));
    expect(result.map((chunk) => chunk.byteLength)).toEqual([2, 3]);
  });

  test("limitBytes throws once the budget is exceeded", async () => {
    await expect(collect(limitBytes(chunks(4, 4), 8))).resolves.toHaveLength(2);
    await expect(collect(limitBytes(chunks(4, 5), 8))).rejects.toBeInstanceOf(StreamLimitError);
  });
});

describe("lib/crypto", () => {
  test("base64url round-trips without padding", () => {
    const bytes = randomBytes(31);
    const encoded = encodeBase64Url(bytes);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(decodeBase64Url(encoded)).toEqual(bytes);
  });

  test("timingSafeEqual compares contents and lengths", () => {
    expect(timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true);
    expect(timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false);
    expect(timingSafeEqual(new Uint8Array([1]), new Uint8Array([1, 2]))).toBe(false);
  });

  test("seal/open authenticates ciphertext and rejects tampering", async () => {
    const key = await importAesGcmKey(randomBytes(32));
    const box = await seal(key, new TextEncoder().encode("secret"));

    expect(new TextDecoder().decode(await open(key, box))).toBe("secret");

    box.ciphertext[0] = (box.ciphertext[0] ?? 0) ^ 1;
    await expect(open(key, box)).rejects.toThrow();
  });

  test("rejects keys that are not 256-bit", () => {
    expect(() => importAesGcmKey(randomBytes(16))).toThrow(TypeError);
  });
});
