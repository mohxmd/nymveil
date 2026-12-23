import { describe, expect, test } from "bun:test";

import { eq } from "drizzle-orm";

import { createAccountDeletion } from "#modules/account/deletion";
import { createAuth } from "@nymveil/auth";
import {
  apiKey,
  destination,
  destinationConfiguration,
  domain,
  identity,
  message,
  user,
} from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

const origin = "http://localhost:5173";
const password = "correct-horse-1";
const now = new Date("2026-12-01T12:00:00.000Z");

async function createContext() {
  const db = await createTestDb();
  const deletedKeys: string[] = [];
  const auth = createAuth({
    db,
    secret: "a-test-secret-with-at-least-32-characters",
    baseURL: "http://localhost:3000",
    trustedOrigins: [origin],
    beforeDeleteUser: createAccountDeletion({
      db,
      messageBucket: { delete: async (keys) => void deletedKeys.push(...keys) },
    }),
  });

  const post = (path: string, body: unknown, cookie = "") =>
    auth.handler(
      new Request(`http://localhost:3000/api/auth/${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", origin, cookie },
        body: JSON.stringify(body),
      }),
    );

  /** Signs up a user who owns one of everything. */
  async function signUp(name: string) {
    const response = await post("sign-up/email", {
      name,
      email: `${name}@example.com`,
      password,
    });
    const cookie = response.headers.getSetCookie().map((value) => value.split(";")[0]);
    const { user: created } = await response.json<{ user: { id: string } }>();
    const userId = created.id;

    await db.insert(domain).values({
      id: `domain-${name}`,
      userId,
      hostname: `${name}.example.com`,
      status: "verified",
    });
    await db.insert(apiKey).values({
      id: `key-${name}`,
      userId,
      name: "Agent",
      start: "nv_abcdef",
      keyHash: `hash-${name}`,
      scope: "own",
    });
    await db.insert(destination).values({
      id: `destination-${name}`,
      userId,
      provider: "telegram",
      label: "Phone",
      targetRef: "1",
    });
    await db.insert(destinationConfiguration).values({
      destinationId: `destination-${name}`,
      ciphertext: "sealed",
      nonce: "nonce",
    });
    await addIdentity(`identity-${name}`, userId, `domain-${name}`);
    await db.insert(message).values({
      id: `message-${name}`,
      userId,
      identityId: `identity-${name}`,
      direction: "inbound",
      dedupeKey: `dedupe-${name}`,
      fromAddress: "a@shop.test",
      toAddresses: ["b@example.com"],
      sizeBytes: 1,
      storageKey: `messages/${name}.eml`,
      expiresAt: now,
    });
    return { userId, cookie: cookie.join("; ") };
  }

  async function addIdentity(id: string, userId: string, domainId: string) {
    await db.insert(identity).values({
      id,
      userId,
      domainId,
      localPart: id,
      address: `${id}@${domainId}.example.com`,
      label: id,
    });
  }

  return { db, post, signUp, addIdentity, deletedKeys };
}

describe("account deletion", () => {
  test("removes the user's data and stored mail, and nobody else's", async () => {
    const { db, post, signUp, deletedKeys } = await createContext();
    const alice = await signUp("alice");
    const bob = await signUp("bob");

    expect((await post("delete-user", { password }, alice.cookie)).status).toBe(200);

    expect(deletedKeys).toEqual(["messages/alice.eml"]);
    for (const table of [domain, apiKey, destination, identity, message]) {
      const rows = await db.select({ userId: table.userId }).from(table);
      expect(rows).toEqual([{ userId: bob.userId }]);
    }
    expect(await db.select().from(destinationConfiguration)).toHaveLength(1);
    expect(await db.select({ id: user.id }).from(user)).toEqual([{ id: bob.userId }]);
  });

  test("needs the right password, even right after signing in", async () => {
    const { db, post, signUp, deletedKeys } = await createContext();
    const alice = await signUp("alice");

    for (const body of [{}, { password: "" }, { password: "wrong-password" }]) {
      expect((await post("delete-user", body, alice.cookie)).status).toBe(400);
    }
    expect(deletedKeys).toEqual([]);
    expect(await db.select().from(user)).toHaveLength(1);
  });

  test("is refused while others have addresses on the user's domain", async () => {
    const { db, post, signUp, addIdentity, deletedKeys } = await createContext();
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    await addIdentity("shared", bob.userId, "domain-alice");

    const response = await post("delete-user", { password }, alice.cookie);
    expect(response.status).toBe(409);
    expect(await response.json<unknown>()).toMatchObject({ code: "DOMAIN_IN_USE" });
    expect(deletedKeys).toEqual([]);
    expect(await db.select().from(user).where(eq(user.id, alice.userId))).toHaveLength(1);
  });
});
