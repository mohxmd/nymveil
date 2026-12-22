import { describe, expect, test } from "bun:test";

import { encodeUtf8, importAesGcmKey, open, unpackSealedBox } from "#lib/crypto";
import { DEFAULT_MESSAGE_RETENTION_MS, NymveilError } from "@nymveil/core";
import { domain, identity, message, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

import { createInboundMessageStore, type MessageBucket } from "./messages";
import type { InboundMessage } from "./types";

const receivedAt = new Date("2026-12-01T12:00:00.000Z");

function createKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return { bytes, base64: btoa(String.fromCharCode(...bytes)) };
}

function createFakeBucket() {
  const objects = new Map<string, { value: Uint8Array; metadata: Record<string, string> }>();
  const bucket: MessageBucket = {
    async put(key, value, options) {
      objects.set(key, { value, metadata: options.customMetadata });
      return null;
    },
  };
  return { bucket, objects };
}

async function createSeededDb() {
  const db = await createTestDb();
  await db.insert(user).values({ id: "user-1", name: "Owner", email: "owner@example.com" });
  await db.insert(domain).values({
    id: "domain-1",
    userId: "user-1",
    hostname: "example.com",
    status: "verified",
  });
  await db.insert(identity).values({
    id: "identity-1",
    userId: "user-1",
    domainId: "domain-1",
    localPart: "shop",
    address: "shop@example.com",
    label: "Shop",
  });
  return db;
}

const raw = encodeUtf8("Subject: Order\r\n\r\nYour order shipped.");

const inboundMessage: InboundMessage = {
  eventId: "<order-1@shop.test>",
  userId: "user-1",
  identityId: "identity-1",
  messageRetentionHours: 720,
  receivedAt,
  email: {
    raw,
    from: "orders@shop.test",
    to: ["shop@example.com"],
    subject: "Order",
    messageId: "<order-1@shop.test>",
    inReplyTo: null,
    preview: "Your order shipped.",
    verificationCode: null,
    attachmentCount: 0,
  },
};

describe("inbound message store", () => {
  test("encrypts the raw email into the bucket and records its metadata", async () => {
    const db = await createSeededDb();
    const key = createKey();
    const { bucket, objects } = createFakeBucket();
    const store = createInboundMessageStore({ db, bucket, encryptionKey: key.base64 });

    expect(await store.save(inboundMessage)).toBe("stored");

    const [row] = await db.select().from(message);
    expect(row).toMatchObject({
      userId: "user-1",
      identityId: "identity-1",
      direction: "inbound",
      rfcMessageId: "<order-1@shop.test>",
      fromAddress: "orders@shop.test",
      toAddresses: ["shop@example.com"],
      subject: "Order",
      preview: "Your order shipped.",
      sizeBytes: raw.byteLength,
      readAt: null,
      expiresAt: new Date(receivedAt.getTime() + DEFAULT_MESSAGE_RETENTION_MS),
    });
    expect(row?.storageKey).toMatch(/^messages\/user-1\/[0-9a-f]{64}\.eml$/);

    const object = objects.get(row?.storageKey ?? "");
    expect(object?.metadata).toEqual({ keyVersion: "1" });
    const sealed = new Uint8Array(object?.value ?? []);
    expect(new TextDecoder().decode(sealed)).not.toContain("order shipped");

    const plaintext = await open(await importAesGcmKey(key.bytes), unpackSealedBox(sealed));
    expect(plaintext).toEqual(raw);
  });

  test("stores a retried event once", async () => {
    const db = await createSeededDb();
    const { bucket, objects } = createFakeBucket();
    const store = createInboundMessageStore({ db, bucket, encryptionKey: createKey().base64 });

    expect(await store.save(inboundMessage)).toBe("stored");
    expect(await store.save(inboundMessage)).toBe("duplicate");

    expect(await db.select().from(message)).toHaveLength(1);
    expect(objects.size).toBe(1);
  });

  test("fails without writing anything when the key is missing", async () => {
    const db = await createSeededDb();
    const { bucket, objects } = createFakeBucket();
    const store = createInboundMessageStore({ db, bucket, encryptionKey: undefined });

    await expect(store.save(inboundMessage)).rejects.toBeInstanceOf(NymveilError);
    expect(objects.size).toBe(0);
    expect(await db.select().from(message)).toHaveLength(0);
  });
});
