import { describe, expect, test } from "bun:test";

import { parseSharedDomainPolicy } from "./shared";

describe("parseSharedDomainPolicy", () => {
  test("empty config means no shared domains and no limits", () => {
    const policy = parseSharedDomainPolicy({});
    expect(policy.hostnames.size).toBe(0);
    expect(policy.limits).toEqual({
      maxActiveIdentities: null,
      maxChosenNames: null,
      maxInboundPerDay: null,
      maxRetentionHours: null,
    });
  });

  test("normalizes hostnames and reads limits", () => {
    const policy = parseSharedDomainPolicy({
      SHARED_MAIL_DOMAINS: " Mail.Example.COM., other.test ,",
      SHARED_MAX_IDENTITIES: "10",
      SHARED_MAX_CHOSEN_NAMES: "5",
      SHARED_MAX_INBOUND_PER_DAY: "200",
      SHARED_MAX_RETENTION_HOURS: "168",
    });
    expect([...policy.hostnames]).toEqual(["mail.example.com", "other.test"]);
    expect(policy.limits).toEqual({
      maxActiveIdentities: 10,
      maxChosenNames: 5,
      maxInboundPerDay: 200,
      maxRetentionHours: 168,
    });
  });

  test.each(["0", "-1", "ten", "1.5"])(
    "refuses limit %p instead of treating it as unlimited",
    (value) => {
      expect(() => parseSharedDomainPolicy({ SHARED_MAX_IDENTITIES: value })).toThrow(TypeError);
    },
  );
});
