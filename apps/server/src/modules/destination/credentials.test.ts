import { describe, expect, test } from "bun:test";

import { NymveilError } from "@nymveil/core";
import { destination, destinationConfiguration, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

import { createDestinationCredentialStore } from "./credentials";

function key(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function createSeededDb() {
  const db = await createTestDb();

  await db.insert(user).values({ id: "user-1", name: "Test", email: "test@example.com" });
  await db.insert(destination).values({
    id: "destination-1",
    userId: "user-1",
    provider: "telegram",
    label: "Telegram",
    targetRef: "chat-1",
  });
  return db;
}

describe("destination credential store", () => {
  test("encrypts credentials at rest and decrypts them on read", async () => {
    const db = await createSeededDb();
    const store = createDestinationCredentialStore(db, key());
    const configuration = { botToken: "secret-token", protectContent: true };

    await store.save("destination-1", configuration);

    const rows = await db.select().from(destinationConfiguration);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.ciphertext).not.toContain("secret-token");
    await expect(store.get("destination-1")).resolves.toEqual(configuration);
  });

  test("rejects invalid encryption keys without exposing configuration details", async () => {
    const db = await createSeededDb();
    const store = createDestinationCredentialStore(db, "invalid-key");

    await expect(
      store.save("destination-1", { webhookUrl: "https://example.test" }),
    ).rejects.toMatchObject({ code: "unavailable" });
    await expect(
      store.save("destination-1", { webhookUrl: "https://example.test" }),
    ).rejects.toBeInstanceOf(NymveilError);
  });
});
