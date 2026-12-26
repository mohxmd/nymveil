import { expect, test } from "bun:test";

import { sendingPauseReason } from "./sending";

test("pauses sending after two complaints or too many bounces", () => {
  const reason = (sent: number, bounces: number, complaints: number) =>
    sendingPauseReason({ sent, bounces, complaints });

  expect(reason(500, 0, 1)).toBeNull();
  expect(reason(500, 0, 2)).toBe("complaints");
  expect(reason(49, 10, 0)).toBeNull();
  expect(reason(50, 1, 0)).toBeNull();
  expect(reason(50, 2, 0)).toBe("bounces");
});
