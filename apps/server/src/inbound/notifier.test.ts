import { afterEach, describe, expect, test } from "bun:test";

import type { DestinationRecord } from "@nymveil/core";
import { generateWebhookSecret, verifyWebhook } from "@nymveil/notifications";

import {
  classifyFailure,
  createDestinationNotifier,
  createTestNotifier,
  toNotificationPayload,
} from "./notifier";

const event = {
  eventId: "event-1",
  identityId: "identity-1",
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

const delivery = { id: "attempt-1" };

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

    await expect(notify(event, discordDestination, delivery)).resolves.toBeNull();
    expect(requests).toHaveLength(1);
    expect(requests[0]?.url).toBe(discordConfig.webhookUrl);
  });

  test("reports a configuration error when no credentials are stored", async () => {
    const requests = mockFetch();
    const notify = createDestinationNotifier({ get: async () => null });

    await expect(notify(event, discordDestination, delivery)).resolves.toBe("configuration_error");
    expect(requests).toHaveLength(0);
  });

  test("ignores stored provider configuration that no longer validates", async () => {
    const requests = mockFetch();
    const notify = createDestinationNotifier({
      get: async () => ({ webhookUrl: "https://attacker.example.test/api/webhooks/1" }),
    });

    await expect(notify(event, discordDestination, delivery)).resolves.toBe("configuration_error");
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

    await expect(
      notify(event, { ...discordDestination, provider: "pager" }, delivery),
    ).resolves.toBe("configuration_error");
    await expect(notify(event, { ...discordDestination, targetRef: null }, delivery)).resolves.toBe(
      "configuration_error",
    );
    expect(credentialReads).toBe(0);
  });

  test("a revoked webhook is a configuration error the user must fix", async () => {
    mockFetch(() => new Response("Invalid Webhook Token", { status: 401 }));
    const notify = createDestinationNotifier({ get: async () => discordConfig });

    await expect(notify(event, discordDestination, delivery)).resolves.toBe("configuration_error");
  });

  test("a 400 is a provider rejection whatever its text says", async () => {
    mockFetch(() => new Response("rate limited, timeout", { status: 400 }));
    const notify = createDestinationNotifier({ get: async () => discordConfig });

    await expect(notify(event, discordDestination, delivery)).resolves.toBe("provider_rejected");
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
      delivery,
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
    ["configuration", "configuration_error"],
    ["rejected", "provider_rejected"],
    ["rate_limited", "provider_rate_limited"],
    ["timeout", "provider_timeout"],
    ["unavailable", "provider_unavailable"],
    ["network", "transport_error"],
  ] as const)("%s → %s", (kind, expected) => {
    expect(classifyFailure({ channel: "discord", success: false, failure: { kind } })).toBe(
      expected,
    );
  });

  test("ignores provider text, which the remote server controls", () => {
    expect(
      classifyFailure({ channel: "webhook", success: false, error: "429 rate limited timeout" }),
    ).toBe("unknown");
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

describe("webhook destinations", () => {
  const webhookDestination: DestinationRecord = {
    ...discordDestination,
    id: "destination-webhook",
    provider: "webhook",
    targetRef: "hooks.example.com",
  };

  function captureRaw() {
    const requests: { url: string; headers: Headers; body: string }[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      requests.push({
        url: String(input),
        headers: new Headers(init?.headers),
        body: String(init?.body),
      });
      return new Response(null, { status: 204 });
    }) as typeof fetch;
    return requests;
  }

  test("posts a signed message.received event keyed by the attempt id", async () => {
    const requests = captureRaw();
    const signingSecret = generateWebhookSecret();
    const notify = createDestinationNotifier({
      get: async () => ({ url: "https://hooks.example.com/nymveil", signingSecret }),
    });

    await expect(
      notify({ ...event, verificationCode: "123456" }, webhookDestination, delivery),
    ).resolves.toBeNull();

    const [request] = requests;
    if (!request) throw new Error("no request was sent");
    expect(request.url).toBe("https://hooks.example.com/nymveil");
    expect(request.headers.get("webhook-id")).toBe("attempt-1");
    expect(await verifyWebhook(signingSecret, request.headers, request.body)).toBe(true);
    expect(JSON.parse(request.body)).toEqual({
      type: "message.received",
      timestamp: "2026-08-30T12:00:00.000Z",
      data: {
        identity: { id: "identity-1", address: "github-k7x2@example.com", label: "GitHub" },
        message: {
          from: "noreply@example.test",
          subject: "Welcome",
          receivedAt: "2026-08-30T12:00:00.000Z",
        },
        // Not opted in, so the code stays out.
        verificationCode: null,
      },
    });
  });

  test("includes the code only when the destination opts in", async () => {
    const requests = captureRaw();
    const notify = createDestinationNotifier({
      get: async () => ({
        url: "https://hooks.example.com/nymveil",
        signingSecret: generateWebhookSecret(),
      }),
    });

    await notify(
      { ...event, verificationCode: "123456" },
      { ...webhookDestination, includeVerificationCode: true },
      delivery,
    );
    expect(JSON.parse(requests[0]?.body ?? "{}").data.verificationCode).toBe("123456");
  });

  test("a test notification is signed and never looks like real mail", async () => {
    const requests = captureRaw();
    const signingSecret = generateWebhookSecret();
    const sendTest = createTestNotifier({
      get: async () => ({ url: "https://hooks.example.com/nymveil", signingSecret }),
    });

    await expect(sendTest(webhookDestination)).resolves.toBeNull();

    const [request] = requests;
    if (!request) throw new Error("no request was sent");
    expect(await verifyWebhook(signingSecret, request.headers, request.body)).toBe(true);
    expect(JSON.parse(request.body)).toMatchObject({ type: "destination.test", data: {} });
  });

  test("a stored config pointing at a private host is a configuration error", async () => {
    const requests = captureRaw();
    const notify = createDestinationNotifier({
      get: async () => ({ url: "https://10.0.0.1/x", signingSecret: generateWebhookSecret() }),
    });

    await expect(notify(event, webhookDestination, delivery)).resolves.toBe("configuration_error");
    expect(requests).toHaveLength(0);
  });
});
