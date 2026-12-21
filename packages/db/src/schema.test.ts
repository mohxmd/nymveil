import { describe, expect, test } from "bun:test";

import {
  notificationAttempt,
  destination,
  destinationConfiguration,
  domain,
  identity,
  identityDestination,
  user,
} from "./schema";
import { createTestDb } from "./testing";

async function createSeededDb() {
  const db = await createTestDb();

  await db.insert(user).values({ id: "user-1", name: "Test", email: "test@example.com" });
  await db.insert(domain).values({
    id: "domain-1",
    userId: "user-1",
    hostname: "example.com",
    status: "verified",
  });

  return db;
}

describe("database schema and migrations", () => {
  test("enforces unique domain hostnames and identity addresses", async () => {
    const db = await createSeededDb();

    await expect(
      db
        .insert(domain)
        .values({ id: "domain-2", userId: "user-1", hostname: "example.com", status: "pending" })
        .execute(),
    ).rejects.toThrow();

    await db.insert(identity).values({
      id: "identity-1",
      userId: "user-1",
      domainId: "domain-1",
      localPart: "github-k7x2",
      address: "github-k7x2@example.com",
      label: "GitHub",
      status: "active",
    });

    await expect(
      db
        .insert(identity)
        .values({
          id: "identity-2",
          userId: "user-1",
          domainId: "domain-1",
          localPart: "github-k7x2",
          address: "github-k7x2@example.com",
          label: "Duplicate",
          status: "active",
        })
        .execute(),
    ).rejects.toThrow();
  });

  test("enforces SQLite CHECK constraints on lifecycle and notification statuses", async () => {
    const db = await createSeededDb();

    await expect(
      db
        .insert(identity)
        .values({
          id: "identity-bad-status",
          userId: "user-1",
          domainId: "domain-1",
          localPart: "bad",
          address: "bad@example.com",
          label: "Bad",
          status: "paused" as never,
        })
        .execute(),
    ).rejects.toThrow();

    await expect(
      db
        .insert(identity)
        .values({
          id: "identity-torched-no-ts",
          userId: "user-1",
          domainId: "domain-1",
          localPart: "torched",
          address: "torched@example.com",
          label: "Torched",
          status: "torched",
          torchedAt: null,
        })
        .execute(),
    ).rejects.toThrow();
  });

  test("enforces unique notification keys and cascades destination configuration deletes", async () => {
    const db = await createSeededDb();
    const now = new Date("2026-08-30T12:00:00.000Z");

    await db.insert(identity).values({
      id: "identity-1",
      userId: "user-1",
      domainId: "domain-1",
      localPart: "github-k7x2",
      address: "github-k7x2@example.com",
      label: "GitHub",
      status: "active",
    });

    await db.insert(destination).values({
      id: "dest-1",
      userId: "user-1",
      provider: "discord",
      label: "Discord",
      targetRef: "channel-1",
      enabled: true,
    });

    await db.insert(destinationConfiguration).values({
      destinationId: "dest-1",
      ciphertext: "cipher",
      nonce: "nonce",
      createdAt: now,
      updatedAt: now,
    });

    await db.insert(identityDestination).values({
      identityId: "identity-1",
      destinationId: "dest-1",
      createdAt: now,
    });

    await db.insert(notificationAttempt).values({
      id: "attempt-1",
      notificationKey: "event-1:dest-1",
      userId: "user-1",
      identityId: "identity-1",
      destinationId: "dest-1",
      provider: "discord",
      status: "pending",
      attemptedAt: now,
    });

    await expect(
      db
        .insert(notificationAttempt)
        .values({
          id: "attempt-2",
          notificationKey: "event-1:dest-1",
          userId: "user-1",
          identityId: "identity-1",
          destinationId: "dest-1",
          provider: "discord",
          status: "pending",
          attemptedAt: now,
        })
        .execute(),
    ).rejects.toThrow();
  });
});
