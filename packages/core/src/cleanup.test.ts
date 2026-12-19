import { describe, expect, test } from "bun:test";

import { defaultCleanupPolicy, resolveCleanupPolicy } from "./index";

describe("resolveCleanupPolicy", () => {
  test("returns default retention and batch limits", () => {
    expect(resolveCleanupPolicy()).toEqual(defaultCleanupPolicy);
    expect(resolveCleanupPolicy({ batchSize: 25 })).toEqual({
      ...defaultCleanupPolicy,
      batchSize: 25,
    });
  });

  test("rejects invalid policy values", () => {
    expect(() => resolveCleanupPolicy({ batchSize: 0 })).toThrow();
    expect(() => resolveCleanupPolicy({ expiredIdentityRetentionMs: -1 })).toThrow();
  });
});
