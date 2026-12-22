import { describe, expect, test } from "bun:test";

import type { AuthSession } from "#lib/router";
import { createTestApp, testSession } from "#tests/_helpers";
import { NymveilError, type MessageRecord } from "@nymveil/core";

import type { MessageService } from "./service";

const now = new Date("2026-12-01T12:00:00.000Z");

const record: MessageRecord = {
  id: "message-1",
  userId: "user-1",
  identityId: "identity-1",
  direction: "inbound",
  dedupeKey: "dedupe-1",
  rfcMessageId: "<m1@shop.test>",
  inReplyTo: null,
  fromAddress: "orders@shop.test",
  toAddresses: ["shop@example.com"],
  subject: "Your order",
  preview: "Your order shipped.",
  sizeBytes: 120,
  attachmentCount: 0,
  storageKey: "messages/user-1/dedupe-1.eml",
  readAt: null,
  expiresAt: new Date(now.getTime() + 1000),
  createdAt: now,
  updatedAt: now,
};

function createMessageApp(
  service: Partial<MessageService> = {},
  session: AuthSession | null = testSession,
) {
  return createTestApp({ session, messages: service as MessageService });
}

describe("message routes", () => {
  test("rejects unauthenticated requests", async () => {
    const response = await createMessageApp({}, null).request("/api/messages");
    expect(response.status).toBe(401);
  });

  test("lists the session user's messages without internal fields", async () => {
    let received: unknown;
    const app = createMessageApp({
      list: async (caller, query) => {
        received = { userId: caller.userId, query };
        return { messages: [record], nextCursor: "next" };
      },
    });

    const response = await app.request("/api/messages?identityId=identity-1&limit=10");
    const body = (await response.json()) as { messages: Record<string, unknown>[] };

    expect(response.status).toBe(200);
    expect(received).toEqual({
      userId: "user-1",
      query: { identityId: "identity-1", limit: 10 },
    });
    expect(body).toMatchObject({
      messages: [{ id: "message-1", from: "orders@shop.test", readAt: null }],
      nextCursor: "next",
    });
    expect(body.messages[0]).not.toHaveProperty("storageKey");
    expect(body.messages[0]).not.toHaveProperty("dedupeKey");
    expect(body.messages[0]).not.toHaveProperty("userId");
  });

  test("rejects an out-of-range limit", async () => {
    const response = await createMessageApp().request("/api/messages?limit=1000");
    expect(response.status).toBe(400);
  });

  test("returns content with caching disabled", async () => {
    const app = createMessageApp({
      getWithContent: async () => ({
        message: record,
        content: {
          text: "Hi",
          html: "<p>Hi</p>",
          blockedRemoteContent: 0,
          verification: { code: null, links: [] },
          attachments: [],
        },
      }),
    });

    const response = await app.request("/api/messages/message-1");

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await response.json()) as unknown).toMatchObject({
      message: { id: "message-1", rfcMessageId: "<m1@shop.test>" },
      content: { text: "Hi", html: "<p>Hi</p>" },
    });
  });

  test("maps a missing message to 404", async () => {
    const app = createMessageApp({
      getWithContent: async () => {
        throw new NymveilError("not_found", "The requested message was not found.");
      },
    });

    expect((await app.request("/api/messages/other")).status).toBe(404);
  });

  test("marks a message read", async () => {
    let received: unknown;
    const app = createMessageApp({
      update: async (caller, messageId, input) => {
        received = { userId: caller.userId, messageId, input };
        return { ...record, readAt: now };
      },
    });

    const response = await app.request("/api/messages/message-1", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ read: true }),
    });

    expect(response.status).toBe(200);
    expect(received).toEqual({ userId: "user-1", messageId: "message-1", input: { read: true } });
    expect((await response.json()) as unknown).toMatchObject({
      message: { readAt: now.toISOString() },
    });
  });

  test("deletes a message", async () => {
    let received: unknown;
    const app = createMessageApp({
      delete: async (caller, messageId) => {
        received = { userId: caller.userId, messageId };
      },
    });

    const response = await app.request("/api/messages/message-1", { method: "DELETE" });

    expect(response.status).toBe(200);
    expect(received).toEqual({ userId: "user-1", messageId: "message-1" });
  });
});
