import { describe, expect, test } from "bun:test";

import {
  generateLocalPart,
  hasExpired,
  isRoutable,
  normalizeAddress,
  normalizeDestinationTargetRef,
  normalizeExpiration,
  normalizeHostname,
  normalizeLabel,
  normalizeLocalPart,
  normalizeVerificationToken,
} from "./index";

const now = new Date("2026-08-30T12:00:00.000Z");

describe("core domain rules", () => {
  test("normalizes valid hostnames, local parts, labels, and addresses", () => {
    expect(normalizeHostname(" Example.COM. ")).toBe("example.com");
    expect(normalizeLocalPart(" GitHub-K7X2 ")).toBe("github-k7x2");
    expect(normalizeAddress("GitHub-K7X2@Example.COM.")).toBe("github-k7x2@example.com");
    expect(normalizeLabel("  GitHub   Account  ")).toBe("GitHub Account");
  });

  test("rejects invalid hostnames, local parts, and oversized addresses", () => {
    expect(() => normalizeHostname("localhost")).toThrow();
    expect(() => normalizeHostname("-example.com")).toThrow();
    expect(() => normalizeLocalPart(".github")).toThrow();
    expect(() => normalizeLocalPart("github.")).toThrow();
    expect(() => normalizeAddress("missing-at")).toThrow();
    expect(() => normalizeAddress("github@example")).toThrow();
    expect(() => normalizeAddress(`${"a".repeat(64)}@example.com`)).not.toThrow();
    expect(() => normalizeAddress(`${"a".repeat(65)}@example.com`)).toThrow();
  });

  test("validates expirations and routing status", () => {
    expect(normalizeExpiration(null, now)).toBeNull();
    expect(() => normalizeExpiration(now, now)).toThrow();
    expect(() => normalizeExpiration(new Date("2026-08-30T11:59:00.000Z"), now)).toThrow();

    const future = new Date("2026-08-30T13:00:00.000Z");
    expect(normalizeExpiration(future, now)).toEqual(future);

    expect(hasExpired({ expiresAt: now }, now)).toBe(true);
    expect(hasExpired({ expiresAt: future }, now)).toBe(false);
    expect(isRoutable({ status: "active", expiresAt: future }, now)).toBe(true);
    expect(isRoutable({ status: "active", expiresAt: now }, now)).toBe(false);
    expect(isRoutable({ status: "torched", expiresAt: null }, now)).toBe(false);
  });

  test("generates valid 10-char lowercase alphanumeric local parts", () => {
    const localPart = generateLocalPart();
    expect(localPart).toMatch(/^[a-z0-9]{10}$/);
    expect(normalizeLocalPart(localPart)).toBe(localPart);
  });

  test("validates verification tokens and destination target references", () => {
    expect(normalizeVerificationToken("  token-1234567890abcd  ")).toBe("token-1234567890abcd");
    expect(() => normalizeVerificationToken("short")).toThrow();

    expect(normalizeDestinationTargetRef("dashboard", null)).toBeNull();
    expect(() => normalizeDestinationTargetRef("dashboard", "ref")).toThrow();
    expect(normalizeDestinationTargetRef("discord", "  channel-1 ")).toBe("channel-1");
    expect(() => normalizeDestinationTargetRef("telegram", "")).toThrow();
  });
});
