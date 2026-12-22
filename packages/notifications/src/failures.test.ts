import { describe, expect, test } from "bun:test";

import { NotificationConfigurationError, NotificationHttpError } from "./errors";
import { toNotificationFailure } from "./failures";
import { UrlValidationError } from "./http";

describe("toNotificationFailure", () => {
  test.each([
    [401, "configuration"],
    [403, "configuration"],
    [404, "configuration"],
    [410, "configuration"],
    [400, "rejected"],
    [413, "rejected"],
    [408, "timeout"],
    [429, "rate_limited"],
    [500, "unavailable"],
    [503, "unavailable"],
  ] as const)("HTTP %i → %s", (status, kind) => {
    expect(toNotificationFailure(new NotificationHttpError("x", status))).toEqual({ kind, status });
  });

  test("classifies by error type, never by message text", () => {
    expect(toNotificationFailure(new UrlValidationError("blocked"))).toEqual({
      kind: "configuration",
    });
    expect(toNotificationFailure(new NotificationConfigurationError("bad"))).toEqual({
      kind: "configuration",
    });
    expect(toNotificationFailure(new DOMException("slow", "TimeoutError"))).toEqual({
      kind: "timeout",
    });
    expect(toNotificationFailure(new TypeError("fetch failed"))).toEqual({ kind: "network" });
    expect(toNotificationFailure(new Error("429 rate limit timeout"))).toEqual({ kind: "unknown" });
  });
});
