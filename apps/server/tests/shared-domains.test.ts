import { describe, expect, test } from "bun:test";

import { createInboundRouting } from "#inbound/routing";
import { serializeDomain } from "#modules/domain/model";
import { createDomainService } from "#modules/domain/service";
import { createIdentityService } from "#modules/identity/service";
import { createUsageService } from "#modules/usage/service";
import { sessionCaller, type SharedDomainPolicy } from "@nymveil/core";
import { domain, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

const now = new Date("2026-12-22T10:00:00.000Z");

const policy: SharedDomainPolicy = {
  hostnames: new Set(["shared.test"]),
  limits: {
    maxActiveIdentities: 2,
    maxChosenNames: null,
    maxInboundPerDay: 2,
    maxRetentionHours: 168,
  },
};

async function createContext(maxInboundPerDay: number | null = null) {
  const db = await createTestDb();
  await db.insert(user).values([
    { id: "operator", name: "Operator", email: "operator@example.com" },
    { id: "user-1", name: "One", email: "one@example.com" },
  ]);
  await db.insert(domain).values([
    { id: "shared", userId: "operator", hostname: "shared.test", status: "verified" },
    { id: "custom", userId: "operator", hostname: "custom.test", status: "verified" },
  ]);
  let index = 0;
  const options = { sharedDomains: policy, maxInboundPerDay, now: () => now };
  return {
    db,
    identities: createIdentityService(db, {
      ...options,
      generateLocalPart: () => `local${index++}`,
    }),
    domains: createDomainService(db, {
      routeMail: async () => null,
      ...options,
      messageBucket: { delete: async () => {} },
      resolveTxt: async () => [],
    }),
    usage: createUsageService(db, options),
    routing: createInboundRouting(db, options),
  };
}

const user1 = sessionCaller("user-1");
const operator = sessionCaller("operator");

describe("shared domains", () => {
  test("anyone can use them within the identity quota; the owner is unlimited", async () => {
    const { identities } = await createContext();

    await identities.create(user1, { domainId: "shared", label: "A" });
    const second = await identities.create(user1, { domainId: "shared", label: "B" });
    await expect(
      identities.create(user1, { domainId: "shared", label: "C" }),
    ).rejects.toMatchObject({ code: "quota_exceeded" });

    // Torching frees a slot.
    await identities.torch(user1, second.id);
    await identities.create(user1, { domainId: "shared", label: "C" });

    for (const label of ["1", "2", "3"]) {
      await identities.create(operator, { domainId: "shared", label });
    }
    // Other people's custom domains stay closed.
    await expect(
      identities.create(user1, { domainId: "custom", label: "X" }),
    ).rejects.toMatchObject({ code: "invalid_input" });
  });

  test("retention defaults down to the cap and longer requests are refused", async () => {
    const { identities } = await createContext();

    const record = await identities.create(user1, { domainId: "shared", label: "A" });
    expect(record.messageRetentionHours).toBe(168);
    await expect(
      identities.create(user1, { domainId: "shared", label: "B", messageRetentionHours: 169 }),
    ).rejects.toMatchObject({ code: "quota_exceeded" });
    await expect(
      identities.update(user1, record.id, { messageRetentionHours: 720 }),
    ).rejects.toMatchObject({ code: "quota_exceeded" });

    const own = await identities.create(operator, { domainId: "shared", label: "Mine" });
    expect(own.messageRetentionHours).toBe(720);
  });

  test("users see shared domains without the owner's details", async () => {
    const { domains } = await createContext();

    const listed = await domains.list("user-1");
    expect(listed.map((item) => serializeDomain(item, "user-1"))).toEqual([
      expect.objectContaining({ hostname: "shared.test", shared: true, userId: null }),
    ]);

    const forOwner = await domains.list("operator");
    expect(forOwner.map((item) => [item.hostname, item.shared])).toEqual([
      ["custom.test", false],
      ["shared.test", true],
    ]);
  });

  test("mail over the daily limit is refused, and usage reports it", async () => {
    const { identities, routing, usage } = await createContext();
    const mine = await identities.create(user1, { domainId: "shared", label: "A" });
    const operators = await identities.create(operator, { domainId: "shared", label: "Ops" });

    const results = [];
    for (let attempt = 0; attempt < 3; attempt += 1) {
      results.push((await routing.route({ recipient: mine.address })).accepted);
    }
    expect(results).toEqual([true, true, false]);
    expect(await routing.route({ recipient: mine.address })).toEqual({
      accepted: false,
      reason: "quota_exceeded",
    });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await routing.route({ recipient: operators.address })).accepted).toBe(true);
    }

    expect(await usage.get("user-1")).toEqual({
      inboundToday: { used: 0, limit: null },
      storageBytes: { used: 0, limit: null },
      sharedIdentities: { used: 1, limit: 2 },
      sharedInboundToday: { used: 4, limit: 2 },
      sharedMaxRetentionHours: 168,
    });
    expect((await usage.get("operator")).sharedInboundToday.used).toBe(0);
  });

  test("a flood on a shared domain doesn't use up the account's own limit", async () => {
    const { identities, routing, usage } = await createContext(3);
    const mine = await identities.create(user1, { domainId: "shared", label: "A" });

    for (let attempt = 0; attempt < 6; attempt += 1) {
      await routing.route({ recipient: mine.address });
    }
    expect((await usage.get("user-1")).inboundToday).toEqual({ used: 2, limit: 3 });
  });
});
