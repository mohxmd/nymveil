import { describe, expect, test } from "bun:test";

import {
  domain,
  identity,
  message,
  oauthClient,
  oauthConsent,
  oauthRefreshToken,
  user,
} from "@nymveil/db";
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

  test("deletes apps nobody uses, and refresh tokens that have expired", async () => {
    const db = await createSeededDb();
    const client = (clientId: string, age: number) => ({
      id: clientId,
      clientId,
      redirectUris: "[]",
      createdAt: new Date(now.getTime() - age * day),
    });
    await db
      .insert(oauthClient)
      .values([
        client("unused", 31),
        client("new", 1),
        client("connected", 31),
        client("known", 31),
      ]);
    await db
      .insert(oauthConsent)
      .values({ id: "consent-1", clientId: "connected", userId: "user-1", scopes: "[]" });
    await db
      .update(identity)
      .set({ createdByClientId: "known", status: "active", expiresAt: null });
    const token = (id: string, days: number) => ({
      id,
      token: id,
      clientId: "connected",
      userId: "user-1",
      scopes: "[]",
      expiresAt: new Date(now.getTime() + days * day),
    });
    await db.insert(oauthRefreshToken).values([token("expired", -1), token("current", 1)]);
    const { bucket } = createFakeBucket();

    const result = await runExpirationCleanup({ db, messageBucket: bucket }, { now: () => now });

    expect(result).toMatchObject({ deletedRefreshTokenCount: 1, deletedOauthClientCount: 1 });
    const clients = await db.select().from(oauthClient);
    expect(clients.map((row) => row.id).sort()).toEqual(["connected", "known", "new"]);
    expect((await db.select().from(oauthRefreshToken)).map((row) => row.id)).toEqual(["current"]);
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
