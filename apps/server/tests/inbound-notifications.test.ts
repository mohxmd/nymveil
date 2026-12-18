import { afterEach, describe, expect, test } from "bun:test";
import {
  NotificationClient,
  type NotificationPayload,
  type NotificationProvider,
} from "@nymveil/notifications";

import {
  createDestinationNotificationResolver,
  createNymveilNotificationDispatcher,
  nymveilNotificationRetryPolicy,
  toNotificationPayload,
} from "../src/inbound/notifications";

const event = {
  identityAddress: "github-k7x2@example.com",
  identityLabel: "GitHub",
  receivedAt: new Date("2026-08-30T12:00:00.000Z"),
  sender: "noreply@example.test",
  subject: "Welcome",
};

const discordDestination = {
  id: "destination-discord",
  userId: "user-1",
  provider: "discord" as const,
  label: "Discord",
  targetRef: "discord-target-1",
  enabled: true,
  createdAt: event.receivedAt,
  updatedAt: event.receivedAt,
};

function createFakeProvider(channel: "discord" | "telegram", calls: NotificationPayload[]) {
  return {
    send: async (payload: NotificationPayload) => {
      calls.push(payload);
      return { channel, success: true };
    },
  } satisfies NotificationProvider;
}

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("Nymveil notification dispatcher", () => {
  test("maps a delivery event and sends only to explicitly selected channels", async () => {
    const calls: NotificationPayload[] = [];
    const client = new NotificationClient({
      providers: {
        discord: createFakeProvider("discord", calls),
        telegram: createFakeProvider("telegram", calls),
      },
    });
    const dispatcher = createNymveilNotificationDispatcher(async () => client);

    const results = await dispatcher.dispatch(event, discordDestination);

    expect(results).toEqual([{ channel: "discord", success: true }]);
    expect(calls).toEqual([
      {
        title: "New email received",
        message: "A message was received for GitHub (github-k7x2@example.com).",
        metadata: {
          address: "github-k7x2@example.com",
          sender: "noreply@example.test",
          subject: "Welcome",
          receivedAt: "2026-08-30T12:00:00.000Z",
        },
      },
    ]);
  });

  test("returns a configuration failure when a destination has no client", async () => {
    const dispatcher = createNymveilNotificationDispatcher(async () => null);

    await expect(dispatcher.dispatch(event, discordDestination)).resolves.toEqual([
      {
        channel: "discord",
        success: false,
        error: "Provider for channel 'discord' is not configured",
      },
    ]);
  });

  test("ignores stored provider configuration that no longer validates", async () => {
    const resolve = createDestinationNotificationResolver({
      get: async () => ({ webhookUrl: "https://attacker.example.test/api/webhooks/1" }),
    });

    await expect(resolve(discordDestination)).resolves.toBeNull();
  });

  test("passes Telegram options through and always sends plain text", async () => {
    const requests: Record<string, unknown>[] = [];
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      requests.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      return Response.json({ ok: true, result: {} });
    }) as typeof fetch;

    const resolve = createDestinationNotificationResolver({
      get: async () => ({
        botToken: "123456:secret-token",
        disableNotification: true,
        messageThreadId: 7,
        parseMode: "HTML",
      }),
    });
    const client = await resolve({
      ...discordDestination,
      id: "destination-telegram",
      provider: "telegram",
      targetRef: "chat-1",
    });

    await client?.send(toNotificationPayload({ ...event, subject: "<a href='x'>y</a>" }), {
      channels: ["telegram"],
    });

    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      chat_id: "chat-1",
      disable_notification: true,
      message_thread_id: 7,
    });
    expect(requests[0]).not.toHaveProperty("parse_mode");
  });

  test("creates a safe metadata-only payload", () => {
    expect(toNotificationPayload({ ...event, subject: null, sender: null })).toEqual({
      title: "New email received",
      message: "A message was received for GitHub (github-k7x2@example.com).",
      metadata: {
        address: "github-k7x2@example.com",
        receivedAt: "2026-08-30T12:00:00.000Z",
      },
    });
  });

  test("uses a bounded retry policy for transient provider failures", () => {
    expect(nymveilNotificationRetryPolicy).toEqual({
      defaultRetries: 2,
      defaultRetryDelay: 250,
      defaultTimeout: 5_000,
    });
  });
});
