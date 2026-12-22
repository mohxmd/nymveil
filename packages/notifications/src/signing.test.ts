import { describe, expect, test } from "bun:test";

import { generateWebhookSecret, signWebhook, verifyWebhook } from "./signing";

// Test vector from the Standard Webhooks reference implementations.
const secret = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw";
const id = "msg_p5jXN8AQM9LWM0D4loKWxJek";
const timestamp = 1614265330;
const body = '{"test": 2432232314}';
const signature = "v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=";

describe("webhook signing", () => {
  test("matches the Standard Webhooks test vector", async () => {
    expect(await signWebhook({ secret, id, timestamp, body })).toBe(signature);
  });

  test("verifies fresh requests and rejects stale or tampered ones", async () => {
    const headers = new Headers({
      "webhook-id": id,
      "webhook-timestamp": String(timestamp),
      "webhook-signature": `v1,other ${signature}`,
    });
    const now = new Date(timestamp * 1000 + 60_000);

    expect(await verifyWebhook(secret, headers, body, { now })).toBe(true);
    expect(await verifyWebhook(secret, headers, `${body} `, { now })).toBe(false);
    expect(
      await verifyWebhook(secret, headers, body, { now: new Date(timestamp * 1000 + 600_000) }),
    ).toBe(false);
  });

  test("generates distinct whsec_ secrets", () => {
    const first = generateWebhookSecret();
    expect(first).toMatch(/^whsec_[A-Za-z0-9+/]{43}=$/);
    expect(generateWebhookSecret()).not.toBe(first);
  });
});
