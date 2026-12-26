import { describe, expect, test } from "bun:test";

import { eq } from "drizzle-orm";

import { runExpirationCleanup } from "#jobs/cleanup";
import { createIdentityService } from "#modules/identity/service";
import { sessionCaller, type Caller, type SharedDomainPolicy } from "@nymveil/core";
import { apiKey, domain, identity, oauthClient, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

const HOUR = 60 * 60 * 1000;
const start = new Date("2026-12-24T12:00:00.000Z");
const person = sessionCaller("user-1");
const key: Caller = { ...person, apiKeyId: "key-1", ownIdentitiesOnly: true };
const app: Caller = { ...person, clientId: "app-1", ownIdentitiesOnly: true };

async function setup(sharedDomains?: SharedDomainPolicy) {
  const db = await createTestDb();
  await db.insert(user).values([
    { id: "user-1", name: "User", email: "user@example.com" },
    { id: "operator", name: "Operator", email: "operator@example.com" },
  ]);
  await db.insert(domain).values({
    id: "domain-1",
    userId: sharedDomains ? "operator" : "user-1",
    hostname: "example.com",
    status: "verified",
    verifiedAt: start,
  });
  await db.insert(apiKey).values({
    id: "key-1",
    userId: "user-1",
    name: "Build bot",
    start: "nv_abc",
    keyHash: "hash",
    scope: "own",
  });
  await db
    .insert(oauthClient)
    .values({ id: "app-1", clientId: "app-1", name: "Claude", redirectUris: "[]" });

  let current = start;
  const identities = createIdentityService(db, { now: () => current, sharedDomains });
  return {
    db,
    identities,
    advance: (hours: number) => (current = new Date(current.getTime() + hours * HOUR)),
    create: (caller: Caller, expiresAt?: string | null) =>
      identities.create(caller, { domainId: "domain-1", label: "Test", expiresAt }),
    cleanup: () =>
      runExpirationCleanup(
        { db, messageBucket: { delete: async () => {} } },
        { now: () => current },
      ),
  };
}

describe("identity lifetime", () => {
  test("agents get 24 hours unless they choose; people keep theirs", async () => {
    const { create } = await setup();
    const tomorrow = new Date(start.getTime() + 24 * HOUR);

    expect(await create(key)).toMatchObject({ expiresAt: tomorrow, createdByName: "Build bot" });
    expect(await create(app)).toMatchObject({ expiresAt: tomorrow, createdByName: "Claude" });
    expect((await create(key, null)).expiresAt).toBeNull();
    expect(await create(person)).toMatchObject({ expiresAt: null, createdByName: null });
  });

  test("remembers who made an address after the key is gone", async () => {
    const { db, identities, create } = await setup();
    const { id } = await create(key);
    await db.delete(apiKey);

    expect(await identities.get(person, id)).toMatchObject({
      createdByApiKeyId: null,
      createdByName: "Build bot",
    });
  });

  test("an expired address comes back with a new expiry, and cleanup leaves it alone", async () => {
    const { identities, create, advance, cleanup } = await setup();
    const { id } = await create(key);
    advance(25);
    expect((await identities.get(person, id)).status).toBe("expired");
    await expect(identities.update(person, id, { label: "New" })).rejects.toThrow("has expired");

    expect(await identities.update(person, id, { expiresAt: null })).toMatchObject({
      status: "active",
      expiresAt: null,
    });
    advance(60 * 24);
    expect((await cleanup()).deletedIdentityCount).toBe(0);
    expect((await identities.get(person, id)).status).toBe("active");
  });

  test("a torched address never comes back", async () => {
    const { identities, create } = await setup();
    const { id } = await create(key);
    await identities.torch(key, id);

    await expect(identities.update(person, id, { expiresAt: null })).rejects.toThrow("torched");
  });

  test("an agent can't extend an address it didn't create", async () => {
    const { identities, create } = await setup();
    const { id } = await create(app);

    await expect(identities.update(key, id, { expiresAt: null })).rejects.toThrow("not found");
  });

  test("bringing an address back counts toward the shared-domain limit", async () => {
    const { identities, create, advance } = await setup({
      hostnames: new Set(["example.com"]),
      limits: {
        maxActiveIdentities: 1,
        maxChosenNames: null,
        maxInboundPerDay: null,
        maxRetentionHours: null,
      },
    });
    const { id } = await create(key);
    advance(25);
    const second = await create(key);

    await expect(identities.update(person, id, { expiresAt: null })).rejects.toThrow("at most 1");
    await identities.torch(person, second.id);
    expect((await identities.update(person, id, { expiresAt: null })).status).toBe("active");
  });

  test("a revoked domain keeps its expired addresses expired", async () => {
    const { db, identities, create, advance } = await setup();
    const { id } = await create(key);
    advance(25);
    await db.update(domain).set({ status: "revoked" });

    await expect(identities.update(person, id, { expiresAt: null })).rejects.toThrow("domain");
    const [row] = await db.select().from(identity).where(eq(identity.id, id));
    expect(row?.status).toBe("expired");
  });
});
