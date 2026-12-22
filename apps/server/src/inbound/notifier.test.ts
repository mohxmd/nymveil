import { afterEach, describe, expect, test } from "bun:test";

import type { DestinationRecord } from "@nymveil/core";

import { classifyFailure, createDestinationNotifier, toNotificationPayload } from "./notifier";

const event = {
  identityAddress: "github-k7x2@example.com",
  identityLabel: "GitHub",
  receivedAt: new Date("2026-08-30T12:00:00.000Z"),
  sender: "noreply@example.test",
  subject: "Welcome",
};

const discordDestination: DestinationRecord = {
  id: "destination-discord",
  userId: "user-1",
  provider: "discord",
  label: "Discord",
  targetRef: "discord-target-1",
  enabled: true,
  includeVerificationCode: false,
  createdAt: event.receivedAt,
  updatedAt: event.receivedAt,
};

const discordConfig = { webhookUrl: "https://discord.com/api/webhooks/1/token" };

interface CapturedRequest {
  url: string;
  body: Record<string, unknown>;
}

function mockFetch(response: () => Response = () => new Response(null, { status: 204 })) {
  const requests: CapturedRequest[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    requests.push({
      url: String(input),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    });
    return response();
  }) as typeof fetch;
  return requests;
}

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("destination notifier", () => {
  test("sends to the stored Discord webhook and resolves success", async () => {
    const requests = mockFetch();
    const notify = createDestinationNotifier({ get: async () => discordConfig });

    await expect(notify(event, discordDestination)).resolves.toBeNull();
    expect(requests).toHaveLength(1);
    expect(requests[0]?.url).toBe(discordConfig.webhookUrl);
  });

  test("reports a configuration error when no credentials are stored", async () => {
    const requests = mockFetch();
    const notify = createDestinationNotifier({ get: async () => null });

    await expect(notify(event, discordDestination)).resolves.toBe("configuration_error");
    expect(requests).toHaveLength(0);
  });

  test("ignores stored provider configuration that no longer validates", async () => {
    const requests = mockFetch();
    const notify = createDestinationNotifier({
      get: async () => ({ webhookUrl: "https://attacker.example.test/api/webhooks/1" }),
    });

    await expect(notify(event, discordDestination)).resolves.toBe("configuration_error");
    expect(requests).toHaveLength(0);
  });

  test("reports a configuration error for providers without a transport", async () => {
    let credentialReads = 0;
    const notify = createDestinationNotifier({
      get: async () => {
        credentialReads += 1;
        return discordConfig;
      },
    });

    await expect(notify(event, { ...discordDestination, provider: "pager" })).resolves.toBe(
      "configuration_error",
    );
    await expect(notify(event, { ...discordDestination, targetRef: null })).resolves.toBe(
      "configuration_error",
    );
    expect(credentialReads).toBe(0);
  });

  test("classifies a provider rejection", async () => {
    mockFetch(() => new Response("Invalid Webhook Token", { status: 401 }));
    const notify = createDestinationNotifier({ get: async () => discordConfig });

    await expect(notify(event, discordDestination)).resolves.toBe("provider_rejected");
  });

  test("passes Telegram options through and always sends plain text", async () => {
    const requests = mockFetch(() => Response.json({ ok: true, result: {} }));
    const notify = createDestinationNotifier({
      get: async () => ({
        botToken: "123456:secret-token",
        disableNotification: true,
        messageThreadId: 7,
        parseMode: "HTML",
      }),
    });

    const result = await notify(
      { ...event, subject: "<a href='x'>y</a>" },
      {
        ...discordDestination,
        id: "destination-telegram",
        provider: "telegram",
        targetRef: "chat-1",
      },
    );

    expect(result).toBeNull();
    expect(requests).toHaveLength(1);
    expect(requests[0]?.body).toMatchObject({
      chat_id: "chat-1",
      disable_notification: true,
      message_thread_id: 7,
    });
    expect(requests[0]?.body).not.toHaveProperty("parse_mode");
  });
});

describe("classifyFailure", () => {
  test.each([
    ["Provider for channel 'discord' is not configured", "configuration_error"],
    ["Discord API error: 429 Too Many Requests", "provider_rate_limited"],
    ["The operation timed out: timeout", "provider_timeout"],
    ["Telegram API error: 503 Service Unavailable", "provider_unavailable"],
    ["Invalid Webhook Token", "provider_rejected"],
    ["socket hang up", "transport_error"],
  ] as const)("%s → %s", (error, expected) => {
    expect(classifyFailure({ channel: "discord", success: false, error })).toBe(expected);
  });
});

describe("toNotificationPayload", () => {
  test("adds the verification code only when the destination opted in", () => {
    const withCode = { ...event, verificationCode: "482913" };

    expect(
      toNotificationPayload(withCode, { includeVerificationCode: true }).metadata,
    ).toMatchObject({
      code: "482913",
    });
    expect(
      toNotificationPayload(withCode, { includeVerificationCode: false }).metadata,
    ).not.toHaveProperty("code");
  });

  test("includes sender and subject metadata when present", () => {
    expect(toNotificationPayload(event, { includeVerificationCode: false })).toEqual({
      title: "New email received",
      message: "A message was received for GitHub (github-k7x2@example.com).",
      metadata: {
        address: "github-k7x2@example.com",
        sender: "noreply@example.test",
        subject: "Welcome",
        receivedAt: "2026-08-30T12:00:00.000Z",
      },
    });
  });

  test("omits missing sender and subject", () => {
    expect(
      toNotificationPayload(
        { ...event, subject: null, sender: null },
        { includeVerificationCode: false },
      ),
    ).toEqual({
      title: "New email received",
      message: "A message was received for GitHub (github-k7x2@example.com).",
      metadata: {
        address: "github-k7x2@example.com",
        receivedAt: "2026-08-30T12:00:00.000Z",
      },
    });
  });
});
