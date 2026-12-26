import { describe, expect, test } from "bun:test";

import { NymveilError } from "./errors";
import {
  canUseDomain,
  checkSharedIdentityQuota,
  checkSharedNameQuota,
  isLimitedSharedUse,
  isOverDailyLimit,
  resolveSharedRetentionHours,
  usageDay,
  type SharedDomainPolicy,
} from "./quotas";

const policy: SharedDomainPolicy = {
  hostnames: new Set(["shared.test"]),
  limits: {
    maxActiveIdentities: 10,
    maxChosenNames: 5,
    maxInboundPerDay: 200,
    maxRetentionHours: 168,
  },
};
const shared = { hostname: "shared.test", userId: "operator", status: "verified" as const };
const custom = { hostname: "mine.test", userId: "user-1", status: "verified" as const };

describe("shared domains", () => {
  test("anyone may use a verified shared domain; custom domains only their owner", () => {
    expect(canUseDomain(shared, "user-1", policy)).toBe(true);
    expect(canUseDomain(custom, "user-1", policy)).toBe(true);
    expect(canUseDomain(custom, "user-2", policy)).toBe(false);
    expect(canUseDomain({ ...shared, status: "pending" }, "user-1", policy)).toBe(false);
  });

  test("limits apply to everyone but the operator who owns the domain", () => {
    expect(isLimitedSharedUse(shared, "user-1", policy)).toBe(true);
    expect(isLimitedSharedUse(shared, "operator", policy)).toBe(false);
    expect(isLimitedSharedUse(custom, "user-1", policy)).toBe(false);
  });

  test("identity quota", () => {
    expect(() => checkSharedIdentityQuota(9, policy.limits)).not.toThrow();
    expect(() => checkSharedIdentityQuota(10, policy.limits)).toThrow(NymveilError);
    expect(() =>
      checkSharedIdentityQuota(10_000, { ...policy.limits, maxActiveIdentities: null }),
    ).not.toThrow();
  });

  test("chosen-name quota", () => {
    expect(() => checkSharedNameQuota(4, policy.limits)).not.toThrow();
    expect(() => checkSharedNameQuota(5, policy.limits)).toThrow("at most 5 names");
    expect(() =>
      checkSharedNameQuota(99, { ...policy.limits, maxChosenNames: null }),
    ).not.toThrow();
  });

  test("retention defaults down to the cap and refuses longer requests", () => {
    expect(resolveSharedRetentionHours(undefined, 720, policy.limits)).toBe(168);
    expect(resolveSharedRetentionHours(undefined, 24, policy.limits)).toBe(24);
    expect(resolveSharedRetentionHours(48, 720, policy.limits)).toBe(48);
    expect(() => resolveSharedRetentionHours(169, 720, policy.limits)).toThrow(NymveilError);
  });

  test("daily limit counts the message being checked", () => {
    expect(isOverDailyLimit(200, 200)).toBe(false);
    expect(isOverDailyLimit(201, 200)).toBe(true);
    expect(isOverDailyLimit(1_000_000, null)).toBe(false);
    expect(usageDay(new Date("2026-12-22T23:59:59.999Z"))).toBe("2026-12-22");
  });
});
