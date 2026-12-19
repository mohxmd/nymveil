import { describe, expect, test } from "bun:test";

import { hashDomainToken, verifyDomainToken } from "./tokens";

describe("domain tokens", () => {
  test("hashes and verifies challenge tokens without storing the token", async () => {
    const hash = await hashDomainToken("token-one-123456");

    expect(hash).not.toContain("token-one-123456");
    expect(await verifyDomainToken("token-one-123456", hash)).toBe(true);
    expect(await verifyDomainToken("token-two-123456", hash)).toBe(false);
  });
});
