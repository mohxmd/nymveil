import { describe, expect, test } from "bun:test";

import { createCloudflareTxtResolver } from "./dns";

const answers = (...Answer: { type: number; data: string }[]) =>
  new Response(JSON.stringify({ Status: 0, Answer }));

describe("cloudflare txt resolver", () => {
  test("asks for the name's TXT records and returns every value", async () => {
    const resolveTxt = createCloudflareTxtResolver(async (input, init) => {
      expect(String(input)).toBe(
        "https://cloudflare-dns.com/dns-query?name=_nymveil-challenge.example.com&type=TXT",
      );
      expect(init?.headers).toEqual({ Accept: "application/dns-json" });
      return answers(
        { type: 5, data: "alias.example.com." },
        { type: 16, data: '"first"' },
        { type: 16, data: '"chunked-" "second"' },
      );
    });

    await expect(resolveTxt("_nymveil-challenge.example.com")).resolves.toEqual([
      "first",
      "chunked-second",
    ]);
  });

  test("returns no values when the name has none", async () => {
    const resolveTxt = createCloudflareTxtResolver(async () => Response.json({ Status: 3 }));
    await expect(resolveTxt("example.com")).resolves.toEqual([]);
  });

  test("returns null when the lookup fails", async () => {
    const offline = createCloudflareTxtResolver(async () => {
      throw new Error("network unavailable");
    });
    const failing = createCloudflareTxtResolver(async () => new Response(null, { status: 502 }));

    await expect(offline("example.com")).resolves.toBeNull();
    await expect(failing("example.com")).resolves.toBeNull();
  });
});
