import { describe, expect, test } from "bun:test";
import { NymveilError } from "@nymveil/core";
import { createDb, destination, destinationConfiguration, user } from "@nymveil/db";

import { createDestinationCredentialStore } from "../src/modules/destinations/credentials";

const migrations = [
  "0000_identity_model.sql",
  "0001_cloudy_molecule_man.sql",
  "0002_orange_deathbird.sql",
  "0003_dear_plazm.sql",
  "0004_nice_cloak.sql",
] as const;

function key(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function createTestDb() {
  const db = createDb({ url: "file::memory:" });
  for (const file of migrations) {
    const sql = await Bun.file(
      new URL(`../../../packages/db/src/migrations/${file}`, import.meta.url),
    ).text();
    for (const statement of sql.split("--> statement-breakpoint")) {
      if (statement.trim()) await db.$client.execute(statement);
    }
  }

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
    const db = await createTestDb();
    const store = createDestinationCredentialStore(db, key());
    const configuration = { botToken: "secret-token", protectContent: true };

    await store.save("destination-1", configuration);

    const rows = await db.select().from(destinationConfiguration);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.ciphertext).not.toContain("secret-token");
    await expect(store.get("destination-1")).resolves.toEqual(configuration);
  });

  test("rejects invalid encryption keys without exposing configuration details", async () => {
    const db = await createTestDb();
    const store = createDestinationCredentialStore(db, "invalid-key");

    await expect(
      store.save("destination-1", { webhookUrl: "https://example.test" }),
    ).rejects.toMatchObject({ code: "unavailable" });
    await expect(
      store.save("destination-1", { webhookUrl: "https://example.test" }),
    ).rejects.toBeInstanceOf(NymveilError);
  });
});
