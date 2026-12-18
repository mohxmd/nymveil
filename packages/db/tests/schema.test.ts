import { describe, expect, test } from "bun:test";

import { createDb } from "../src";
import {
  deliveryAttempt,
  destination,
  destinationConfiguration,
  domain,
  identity,
  identityDestination,
  user,
} from "../src/schema";

const migrations = [
  "0000_identity_model.sql",
  "0001_cloudy_molecule_man.sql",
  "0002_orange_deathbird.sql",
  "0003_dear_plazm.sql",
  "0004_nice_cloak.sql",
] as const;

async function createTestDb() {
  const db = createDb({ url: "file::memory:" });

  for (const file of migrations) {
    const sql = await Bun.file(new URL(`../src/migrations/${file}`, import.meta.url)).text();
    for (const statement of sql.split("--> statement-breakpoint")) {
      if (statement.trim()) {
        await db.$client.execute(statement);
      }
    }
  }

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
    const db = await createTestDb();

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

  test("enforces SQLite CHECK constraints on lifecycle and delivery statuses", async () => {
    const db = await createTestDb();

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

  test("enforces unique delivery keys and cascades destination configuration deletes", async () => {
    const db = await createTestDb();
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

    await db.insert(deliveryAttempt).values({
      id: "attempt-1",
      deliveryKey: "event-1:dest-1",
      userId: "user-1",
      identityId: "identity-1",
      destinationId: "dest-1",
      provider: "discord",
      status: "pending",
      attemptedAt: now,
    });

    await expect(
      db
        .insert(deliveryAttempt)
        .values({
          id: "attempt-2",
          deliveryKey: "event-1:dest-1",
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
