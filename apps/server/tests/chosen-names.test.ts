import { describe, expect, test } from "bun:test";

import { eq } from "drizzle-orm";

import { createInboundRouting } from "#inbound/routing";
import { runExpirationCleanup } from "#jobs/cleanup";
import { createAccountDeletion } from "#modules/account/deletion";
import { createIdentityService } from "#modules/identity/service";
import { sessionCaller, type SharedDomainPolicy } from "@nymveil/core";
import { domain, retiredAddress, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

const HOUR = 60 * 60 * 1000;
const start = new Date("2026-12-26T12:00:00.000Z");
const alice = sessionCaller("alice");
const bob = sessionCaller("bob");
const operator = sessionCaller("operator");
const messageBucket = { delete: async () => {} };

const sharedDomains: SharedDomainPolicy = {
  hostnames: new Set(["shared.test"]),
  limits: {
    maxActiveIdentities: null,
    maxChosenNames: 2,
    maxInboundPerDay: null,
    maxRetentionHours: null,
  },
};

async function setup() {
  const db = await createTestDb();
  await db
    .insert(user)
    .values(
      ["operator", "alice", "bob"].map((id) => ({ id, name: id, email: `${id}@example.com` })),
    );
  await db.insert(domain).values([
    { id: "shared", userId: "operator", hostname: "shared.test", status: "verified" },
    { id: "own", userId: "alice", hostname: "alice.test", status: "verified" },
  ]);

  let current = start;
  const now = () => current;
  const identities = createIdentityService(db, { now, sharedDomains });
  return {
    db,
    identities,
    routing: createInboundRouting(db, { now, sharedDomains }),
    advance: (days: number) => (current = new Date(current.getTime() + days * 24 * HOUR)),
    cleanup: () => runExpirationCleanup({ db, messageBucket }, { now }),
    deleteAccount: async (userId: string) => {
      await createAccountDeletion({ db, messageBucket })(userId);
      await db.delete(user).where(eq(user.id, userId));
    },
    create: (caller: typeof alice, domainId: string, name?: string, expiresAt?: string) =>
      identities.create(caller, { domainId, label: "Test", name, expiresAt }),
  };
}

const tomorrow = new Date(start.getTime() + 24 * HOUR).toISOString();

describe("chosen names", () => {
  test("gives the address that was asked for, and it receives mail", async () => {
    const { create, routing } = await setup();

    expect(await create(alice, "own", "Netflix")).toMatchObject({
      address: "netflix@alice.test",
      nameChosen: true,
    });
    expect(await routing.route({ recipient: "Netflix@alice.test" })).toMatchObject({
      accepted: true,
    });
    expect(await create(alice, "own")).toMatchObject({ nameChosen: false });
  });

  test("refuses a name that is taken, or was torched", async () => {
    const { create, identities } = await setup();
    const { id } = await create(alice, "shared", "mohammed");

    await expect(create(bob, "shared", "Mohammed")).rejects.toMatchObject({ code: "conflict" });
    await identities.torch(alice, id);
    await expect(create(bob, "shared", "mohammed")).rejects.toMatchObject({ code: "conflict" });
  });

  test("keeps official names on a shared domain for its owner", async () => {
    const { create } = await setup();

    await expect(create(alice, "shared", "support")).rejects.toThrow("reserved");
    expect((await create(operator, "shared", "support")).address).toBe("support@shared.test");
    expect((await create(alice, "own", "support")).address).toBe("support@alice.test");
  });

  test("limits names on shared domains, and torching doesn't free one", async () => {
    const { create, identities } = await setup();
    await create(alice, "shared", "first");
    const { id } = await create(alice, "shared", "second");
    await identities.torch(alice, id);

    await expect(create(alice, "shared", "third")).rejects.toMatchObject({
      code: "quota_exceeded",
    });
    await create(alice, "shared");
    await create(alice, "own", "third");
    await create(bob, "shared", "third");
  });

  test("a name on a shared domain is never given to someone else after it expired", async () => {
    const { db, create, advance, cleanup } = await setup();
    await create(alice, "shared", "mohammed", tomorrow);
    await create(alice, "shared", undefined, tomorrow);
    await create(alice, "own", "shop", tomorrow);
    advance(40);
    await cleanup();
    expect((await cleanup()).deletedIdentityCount).toBe(0);

    await expect(create(bob, "shared", "mohammed")).rejects.toMatchObject({ code: "conflict" });
    await expect(create(operator, "shared", "mohammed")).rejects.toMatchObject({
      code: "conflict",
    });
    expect((await create(alice, "own", "shop")).address).toBe("shop@alice.test");

    const retired = await db.select().from(retiredAddress);
    expect(retired).toHaveLength(1);
    expect(JSON.stringify(retired)).not.toContain("mohammed");
  });

  test("nor after its owner deleted their account", async () => {
    const { create, deleteAccount } = await setup();
    await create(bob, "shared", "bobby");
    await deleteAccount("bob");

    await expect(create(alice, "shared", "bobby")).rejects.toMatchObject({ code: "conflict" });
  });
});
