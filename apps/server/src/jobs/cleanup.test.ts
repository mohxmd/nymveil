import { describe, expect, test } from "bun:test";

import { domain, identity, message, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

import { runExpirationCleanup } from "./cleanup";

const now = new Date("2026-12-01T12:00:00.000Z");
const day = 24 * 60 * 60 * 1000;

async function createSeededDb() {
  const db = await createTestDb();
  await db.insert(user).values({ id: "user-1", name: "Owner", email: "owner@example.com" });
  await db.insert(domain).values({
    id: "domain-1",
    userId: "user-1",
    hostname: "example.com",
    status: "verified",
  });
  // Expired long enough ago to be purged, unless it still has messages.
  await db.insert(identity).values({
    id: "identity-1",
    userId: "user-1",
    domainId: "domain-1",
    localPart: "old",
    address: "old@example.com",
    label: "Old",
    status: "expired",
    expiresAt: new Date(now.getTime() - 40 * day),
  });
  return db;
}

function messageRow(id: string, expiresAt: Date) {
  return {
    id,
    userId: "user-1",
    identityId: "identity-1",
    direction: "inbound" as const,
    dedupeKey: `dedupe-${id}`,
    fromAddress: "sender@example.test",
    toAddresses: ["old@example.com"],
    sizeBytes: 10,
    storageKey: `messages/user-1/${id}.eml`,
    expiresAt,
  };
}

function createFakeBucket() {
  const deleted: string[] = [];
  return { deleted, bucket: { delete: async (keys: string[]) => void deleted.push(...keys) } };
}

describe("expiration cleanup", () => {
  test("deletes expired message objects and rows, keeping the rest", async () => {
    const db = await createSeededDb();
    await db
      .insert(message)
      .values([
        messageRow("expired", new Date(now.getTime() - day)),
        messageRow("current", new Date(now.getTime() + day)),
      ]);
    const { bucket, deleted } = createFakeBucket();

    const result = await runExpirationCleanup({ db, messageBucket: bucket }, { now: () => now });

    expect(result.deletedMessageCount).toBe(1);
    expect(deleted).toEqual(["messages/user-1/expired.eml"]);
    expect((await db.select().from(message)).map((row) => row.id)).toEqual(["current"]);
  });

  test("keeps an expired identity until its messages are gone", async () => {
    const db = await createSeededDb();
    await db.insert(message).values(messageRow("current", new Date(now.getTime() + day)));
    const { bucket } = createFakeBucket();

    const first = await runExpirationCleanup({ db, messageBucket: bucket }, { now: () => now });
    expect(first.deletedIdentityCount).toBe(0);

    const later = new Date(now.getTime() + 2 * day);
    const second = await runExpirationCleanup({ db, messageBucket: bucket }, { now: () => later });
    expect(second).toMatchObject({ deletedMessageCount: 1, deletedIdentityCount: 1 });
    expect(await db.select().from(identity)).toHaveLength(0);
  });
});
