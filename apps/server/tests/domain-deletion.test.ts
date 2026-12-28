import { describe, expect, test } from "bun:test";

import { createDomainService } from "#modules/domain/service";
import { createIdentityService } from "#modules/identity/service";
import { sessionCaller } from "@nymveil/core";
import { domain, identity, message, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

import { createTestApp } from "./_helpers";

const me = sessionCaller("user-1");

async function createContext() {
  const db = await createTestDb();
  await db.insert(user).values([
    { id: "user-1", name: "Ali", email: "ali@example.com" },
    { id: "user-2", name: "Bob", email: "bob@example.com" },
  ]);
  await db.insert(domain).values([
    { id: "ali", userId: "user-1", hostname: "ali.test", status: "verified" },
    { id: "other", userId: "user-1", hostname: "other.test", status: "verified" },
    { id: "typo", userId: "user-1", hostname: "aly.test", status: "pending" },
    { id: "bob", userId: "user-2", hostname: "bob.test", status: "verified" },
  ]);

  const deletedKeys: string[] = [];
  let bucketFails = false;
  const domains = createDomainService(db, {
    routeMail: async () => null,
    resolveTxt: async () => [],
    messageBucket: {
      delete: async (keys) => {
        if (bucketFails) throw new Error("storage unavailable");
        deletedKeys.push(...keys);
      },
    },
  });
  const identities = createIdentityService(db);

  async function addAddress(domainId: string, name: string) {
    const created = await identities.create(me, { domainId, label: name, name });
    await db.insert(message).values({
      id: `message-${name}`,
      userId: "user-1",
      identityId: created.id,
      direction: "inbound",
      dedupeKey: name,
      fromAddress: "a@shop.test",
      toAddresses: [created.address],
      sizeBytes: 1,
      storageKey: `messages/${name}`,
      expiresAt: new Date(),
    });
    return created;
  }

  const app = createTestApp({ domains });
  return {
    db,
    domains,
    identities,
    deletedKeys,
    addAddress,
    failStorage: (fails: boolean) => (bucketFails = fails),
    remove: (id: string) => app.request(`/api/domains/${id}`, { method: "DELETE" }),
    hostnames: async () =>
      (await db.select().from(domain))
        .map((row) => row.hostname)
        .toSorted((a, b) => (a < b ? -1 : 1)),
  };
}

describe("deleting a domain", () => {
  test("removes its addresses and their mail, and nothing else", async () => {
    const { db, identities, deletedKeys, addAddress, remove, hostnames } = await createContext();
    await addAddress("ali", "hello");
    const torched = await addAddress("ali", "old");
    await identities.torch(me, torched.id);
    await addAddress("other", "kept");

    expect((await remove("ali")).status).toBe(200);

    expect(await hostnames()).toEqual(["aly.test", "bob.test", "other.test"]);
    expect(deletedKeys.toSorted()).toEqual(["messages/hello", "messages/old"]);
    expect((await db.select().from(identity)).map((row) => row.address)).toEqual([
      "kept@other.test",
    ]);
    expect((await db.select().from(message)).map((row) => row.id)).toEqual(["message-kept"]);
  });

  test("a mistyped domain can go, and the same name can be added again", async () => {
    const { domains, remove } = await createContext();
    expect((await remove("typo")).status).toBe(200);
    expect((await domains.create("user-1", "aly.test")).domain.status).toBe("pending");
  });

  test("only its owner can", async () => {
    const { remove, hostnames } = await createContext();
    expect((await remove("bob")).status).toBe(404);
    expect(await hostnames()).toContain("bob.test");
  });

  test("is refused while others have addresses on it", async () => {
    const { db, domains, remove } = await createContext();
    await db.insert(identity).values({
      id: "bobs",
      userId: "user-2",
      domainId: "ali",
      localPart: "bob",
      address: "bob@ali.test",
      label: "Bob",
    });

    expect((await remove("ali")).status).toBe(409);
    const kept = (await domains.list("user-1")).find((item) => item.id === "ali");
    expect(kept?.status).toBe("verified");
  });

  test("if storage fails, it stops mail and can be tried again", async () => {
    const { db, domains, deletedKeys, addAddress, failStorage, remove } = await createContext();
    await addAddress("ali", "hello");
    const key = await domains.createForwardingKey("user-1", "ali");

    failStorage(true);
    expect((await remove("ali")).status).toBe(500);
    expect(await domains.findByForwardingKey(key)).toBeNull();
    expect(await db.select().from(message)).toHaveLength(1);

    failStorage(false);
    expect((await remove("ali")).status).toBe(200);
    expect(deletedKeys).toEqual(["messages/hello"]);
  });
});
