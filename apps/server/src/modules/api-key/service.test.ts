import { describe, expect, test } from "bun:test";

import { apiKey, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

import { API_KEY_PREFIX, createApiKeyService } from "./service";

const day = 24 * 60 * 60 * 1000;

async function createContext() {
  const db = await createTestDb();
  await db.insert(user).values([
    { id: "user-1", name: "One", email: "one@example.com" },
    { id: "user-2", name: "Two", email: "two@example.com" },
  ]);
  let current = new Date("2026-12-01T12:00:00.000Z");
  const service = createApiKeyService(db, { now: () => current });
  return {
    db,
    service,
    advance: (ms: number) => {
      current = new Date(current.getTime() + ms);
    },
  };
}

describe("api key service", () => {
  test("returns the key once and stores only its hash and start", async () => {
    const { db, service } = await createContext();

    const { apiKey: created, key } = await service.create("user-1", {
      name: "Signup agent",
      scope: "own",
      expiresInDays: null,
    });

    expect(key).toStartWith(API_KEY_PREFIX);
    expect(key).toHaveLength(46);
    expect(created.start).toBe(key.slice(0, 9));

    const [row] = await db.select().from(apiKey);
    expect(row?.keyHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(row)).not.toContain(key);
  });

  test("authenticates a valid key as a scoped caller", async () => {
    const { service } = await createContext();
    const { apiKey: created, key } = await service.create("user-1", {
      name: "Agent",
      scope: "own",
      expiresInDays: null,
    });

    const result = await service.authenticate(key);

    expect(result?.user.id).toBe("user-1");
    expect(result?.caller).toEqual({
      userId: "user-1",
      apiKeyId: created.id,
      clientId: null,
      ownIdentitiesOnly: true,
    });
  });

  test("rejects unknown, malformed, and expired keys", async () => {
    const { service, advance } = await createContext();
    const { key } = await service.create("user-1", {
      name: "Short-lived",
      scope: "all",
      expiresInDays: 1,
    });

    expect(await service.authenticate(`${API_KEY_PREFIX}${"x".repeat(43)}`)).toBeNull();
    expect(await service.authenticate("not-a-key")).toBeNull();
    expect(await service.authenticate(key)).not.toBeNull();

    advance(day);
    expect(await service.authenticate(key)).toBeNull();
  });

  test("records last use at most every few minutes", async () => {
    const { service, advance } = await createContext();
    const { key } = await service.create("user-1", {
      name: "A",
      scope: "all",
      expiresInDays: null,
    });

    await service.authenticate(key);
    const [first] = await service.list("user-1");
    expect(first?.lastUsedAt).not.toBeNull();

    advance(60 * 1000);
    await service.authenticate(key);
    const [second] = await service.list("user-1");
    expect(second?.lastUsedAt).toEqual(first?.lastUsedAt ?? null);

    advance(5 * 60 * 1000);
    await service.authenticate(key);
    const [third] = await service.list("user-1");
    expect(third?.lastUsedAt?.getTime()).toBeGreaterThan(first?.lastUsedAt?.getTime() ?? 0);
  });

  test("revokes only the owner's key", async () => {
    const { service } = await createContext();
    const { apiKey: created, key } = await service.create("user-1", {
      name: "A",
      scope: "all",
      expiresInDays: null,
    });

    await expect(service.delete("user-2", created.id)).rejects.toMatchObject({
      code: "not_found",
    });
    await service.delete("user-1", created.id);
    expect(await service.authenticate(key)).toBeNull();
  });

  test("caps keys per user", async () => {
    const { service } = await createContext();
    for (let index = 0; index < 25; index += 1) {
      await service.create("user-1", { name: `k${index}`, scope: "own", expiresInDays: null });
    }

    await expect(
      service.create("user-1", { name: "one too many", scope: "own", expiresInDays: null }),
    ).rejects.toMatchObject({ code: "conflict" });
  });
});
