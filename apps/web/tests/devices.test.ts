/// <reference types="bun" />
import { expect, test } from "bun:test";

import { describeUserAgent } from "../src/lib/server/auth/devices";

test("names browsers that imitate each other correctly", () => {
  const chrome = "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
  const cases = {
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${chrome}`]: "Chrome on Windows",
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${chrome} Edg/143.0.0.0`]: "Edge on Windows",
    [`Mozilla/5.0 (Linux; Android 16; Pixel 10) ${chrome}`]: "Chrome on Android",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Mobile/15E148 Safari/604.1":
      "Safari on iPhone",
    "Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0": "Firefox on Linux",
    "": "Unknown device",
  };

  for (const [userAgent, name] of Object.entries(cases)) {
    expect(describeUserAgent(userAgent)).toBe(name);
  }
});
