import { describe, expect, test } from "bun:test";

import { normalizeText } from "./text";

describe("lib/text", () => {
  test("normalizes whitespace and strips control characters", () => {
    expect(normalizeText("  a\r\n\r\n\r\n\r\nb\t\tc\u0000\u0007 ")).toBe("a\n\nb c");
    expect(normalizeText(" \u0000 ")).toBeNull();
    expect(normalizeText(undefined)).toBeNull();
  });
});
