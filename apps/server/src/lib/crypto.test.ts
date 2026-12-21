import { describe, expect, test } from "bun:test";

import {
  decodeBase64Url,
  encodeBase64Url,
  encodeUtf8,
  importAesGcmKey,
  open,
  packSealedBox,
  randomBytes,
  seal,
  timingSafeEqual,
  unpackSealedBox,
} from "./crypto";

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
    const box = await seal(key, encodeUtf8("secret"));

    expect(new TextDecoder().decode(await open(key, box))).toBe("secret");

    box.ciphertext[0] = (box.ciphertext[0] ?? 0) ^ 1;
    await expect(open(key, box)).rejects.toThrow();
  });

  test("packs a sealed box into one blob and back", async () => {
    const key = await importAesGcmKey(randomBytes(32));
    const packed = packSealedBox(await seal(key, encodeUtf8("message")));

    expect(new TextDecoder().decode(await open(key, unpackSealedBox(packed)))).toBe("message");
    expect(() => unpackSealedBox(randomBytes(12))).toThrow(TypeError);
  });

  test("rejects keys that are not 256-bit", () => {
    expect(() => importAesGcmKey(randomBytes(16))).toThrow(TypeError);
  });
});
