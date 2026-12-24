import { describe, expect, test } from "bun:test";

import type { DestinationRecord, IdentityRecord, InboundRoutingDecision } from "@nymveil/core";

import { createInboundEmailProcessor } from "./processor";
import type {
  InboundEmail,
  InboundMessage,
  InboundMessagePort,
  InboundNotificationPort,
  InboundRoutingPort,
} from "./types";

const now = new Date("2026-08-30T12:00:00.000Z");

const identity: IdentityRecord = {
  id: "identity-1",
  userId: "user-1",
  domainId: "domain-1",
  localPart: "github-k7x2",
  address: "github-k7x2@example.com",
  label: "GitHub",
  status: "active",
  expiresAt: null,
  torchedAt: null,
  createdByApiKeyId: null,
  createdByClientId: null,
  createdByName: null,
  messageRetentionHours: 720,
  createdAt: now,
  updatedAt: now,
};

const destination: DestinationRecord = {
  id: "destination-1",
  userId: "user-1",
  provider: "discord",
  label: "Discord",
  targetRef: "discord-target-1",
  enabled: true,
  includeVerificationCode: false,
  createdAt: now,
  updatedAt: now,
};

function createInboundEmail(rawMessage: string, rawSize = rawMessage.length): InboundEmail {
  return {
    from: "sender@example.test",
    to: "github-k7x2@example.com",
    messageId: "<envelope-1@example.test>",
    rawSize,
    raw: (async function* () {
      yield new TextEncoder().encode(rawMessage);
    })(),
  };
}

const inbox: DestinationRecord = {
  ...destination,
  id: "destination-inbox",
  provider: "inbox",
  label: "Inbox",
  targetRef: null,
};

function acceptedDecision(destinations = [destination]): InboundRoutingDecision {
  return { accepted: true, identity, destinations };
}

function createContext(
  options: {
    routing?: InboundRoutingPort;
    save?: InboundMessagePort["save"];
  } = {},
) {
  const calls: string[] = [];
  const saved: InboundMessage[] = [];
  const sent: Parameters<InboundNotificationPort["send"]>[] = [];

  const processor = createInboundEmailProcessor({
    routing: options.routing ?? { route: async () => acceptedDecision() },
    messages: {
      save: async (message) => {
        calls.push("save");
        saved.push(message);
        return options.save ? options.save(message) : "stored";
      },
    },
    notifications: {
      send: async (...args) => {
        calls.push("send");
        sent.push(args);
        return { status: "succeeded" };
      },
    },
    now: () => now,
  });

  return { processor, calls, saved, sent };
}

describe("inbound email processor", () => {
  test("routes before parsing and notifies with safe metadata for accepted mail", async () => {
    const context = createContext();

    const outcome = await context.processor.process(
      createInboundEmail("Subject: Welcome\r\n\r\nHello from the service."),
    );

    expect(outcome).toEqual({
      status: "accepted",
      message: null,
      notifications: "succeeded",
      destinationCount: 1,
    });
    expect(context.saved).toEqual([]);
    expect(context.sent).toEqual([
      [
        {
          eventId: "<envelope-1@example.test>",
          identityId: "identity-1",
          identityAddress: "github-k7x2@example.com",
          identityLabel: "GitHub",
          receivedAt: now,
          sender: "sender@example.test",
          subject: "Welcome",
          verificationCode: null,
        },
        [destination],
      ],
    ]);
  });

  test("stores inbox mail before notifying, and never notifies the inbox itself", async () => {
    const context = createContext({
      routing: { route: async () => acceptedDecision([inbox, destination]) },
    });

    const outcome = await context.processor.process(
      createInboundEmail("Subject: Code\r\n\r\nYour code is 123456."),
    );

    expect(outcome).toEqual({
      status: "accepted",
      message: "stored",
      notifications: "succeeded",
      destinationCount: 2,
    });
    expect(context.calls).toEqual(["save", "send"]);
    expect(context.saved[0]).toMatchObject({
      eventId: "<envelope-1@example.test>",
      userId: "user-1",
      identityId: "identity-1",
      receivedAt: now,
      email: { subject: "Code", preview: "Your code is 123456." },
    });
    expect(context.sent[0]?.[1]).toEqual([destination]);
  });

  test("skips notifications when the inbox is the only destination", async () => {
    const context = createContext({ routing: { route: async () => acceptedDecision([inbox]) } });

    const outcome = await context.processor.process(createInboundEmail("Subject: Hi\r\n\r\nHi"));

    expect(outcome).toMatchObject({ message: "stored", notifications: null });
    expect(context.sent).toEqual([]);
  });

  test("does not notify when storing fails", async () => {
    const context = createContext({
      routing: { route: async () => acceptedDecision([inbox, destination]) },
      save: async () => {
        throw new Error("bucket unavailable");
      },
    });

    await expect(
      context.processor.process(createInboundEmail("Subject: Hi\r\n\r\nHi")),
    ).rejects.toThrow("bucket unavailable");
    expect(context.sent).toEqual([]);
  });

  test("discards rejected recipients without consuming their raw message", async () => {
    let consumed = false;
    const context = createContext({
      routing: { route: async () => ({ accepted: false, reason: "identity_not_found" }) },
    });
    const message = {
      ...createInboundEmail("Subject: ignored\r\n\r\nignored"),
      raw: (async function* () {
        consumed = true;
        yield new TextEncoder().encode("ignored");
      })(),
    } satisfies InboundEmail;

    expect(await context.processor.process(message)).toEqual({
      status: "rejected",
      reason: "identity_not_found",
    });
    expect(consumed).toBe(false);
    expect(context.calls).toEqual([]);
  });

  test("discards malformed content without storing or notifying", async () => {
    const context = createContext({
      routing: { route: async () => acceptedDecision([inbox, destination]) },
    });

    const outcome = await context.processor.process({
      ...createInboundEmail("Subject: ignored\r\n\r\nignored"),
      raw: {
        [Symbol.asyncIterator]() {
          return {
            async next(): Promise<IteratorResult<Uint8Array>> {
              throw new Error("parser transport failure");
            },
          };
        },
      },
    });

    expect(outcome).toEqual({ status: "unparseable", code: "malformed_message" });
    expect(context.calls).toEqual([]);
  });
});
