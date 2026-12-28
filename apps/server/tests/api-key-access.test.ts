import { describe, expect, test } from "bun:test";

import { isAllowedForApiKey, type RequestCaller } from "#middleware";
import { createApiKeyService } from "#modules/api-key/service";
import { createIdentityService } from "#modules/identity/service";
import { sessionCaller, type Caller } from "@nymveil/core";
import { domain, identity, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

import { createTestApp, testSession } from "./_helpers";

describe("API key route policy", () => {
  test.each([
    ["GET", "/api/api-keys", false, false],
    ["POST", "/api/api-keys", true, false],
    ["GET", "/api/destinations", false, true],
    ["GET", "/api/destinations", true, false],
    ["GET", "/api/identities", true, true],
    ["POST", "/api/identities", true, true],
    ["POST", "/api/identities/id-1/torch", true, true],
    ["GET", "/api/identities/id-1/destinations", true, false],
    ["GET", "/api/messages/m-1", true, true],
    ["DELETE", "/api/messages/m-1", true, true],
    ["GET", "/api/domains", true, true],
    ["POST", "/api/domains", true, false],
    ["DELETE", "/api/domains/domain-1", true, false],
    ["POST", "/api/domains/domain-1/forwarding-key", false, false],
    ["DELETE", "/api/domains/domain-1/forwarding-key", false, false],
    ["POST", "/api/domains/domain-1/cloudflare", false, false],
    ["GET", "/api/notification-attempts", true, false],
    ["POST", "/mcp", true, true],
    ["GET", "/api/messages/m-1/attachments/0", true, true],
    ["DELETE", "/api/messages/m-1/attachments/0", true, false],
    ["GET", "/api/operator/accounts", false, false],
    ["GET", "/api/connected-apps", false, false],
    ["DELETE", "/api/connected-apps/app-1", false, false],
  ] as const)("%s %s (own scope: %p) → allowed %p", (method, path, own, expected) => {
    expect(isAllowedForApiKey(method, path, own)).toBe(expected);
  });
});

describe("API key authentication", () => {
  const ownKeyCaller: RequestCaller = {
    user: testSession.user,
    caller: { userId: "user-1", apiKeyId: "key-1", clientId: null, ownIdentitiesOnly: true },
  };

  function createApp(result: RequestCaller | null) {
    return createTestApp({
      apiKeys: { authenticate: async () => result } as never,
      identities: { list: async () => [] } as never,
    });
  }

  test("a bad key is a 401 even when a session cookie is present", async () => {
    const response = await createApp(null).request("/api/me", {
      headers: { Authorization: "Bearer nv_wrong" },
    });
    expect(response.status).toBe(401);
  });

  test("a key reaches the routes its scope allows", async () => {
    const response = await createApp(ownKeyCaller).request("/api/identities", {
      headers: { Authorization: "Bearer nv_valid" },
    });
    expect(response.status).toBe(200);
  });

  test("a key is refused outside its scope and never manages keys", async () => {
    const app = createApp(ownKeyCaller);
    for (const path of ["/api/destinations", "/api/api-keys"]) {
      const response = await app.request(path, { headers: { Authorization: "Bearer nv_valid" } });
      expect(response.status).toBe(403);
    }
  });
});

describe("own-scoped keys", () => {
  async function createContext() {
    const db = await createTestDb();
    await db.insert(user).values({ id: "user-1", name: "Owner", email: "owner@example.com" });
    await db.insert(domain).values({
      id: "domain-1",
      userId: "user-1",
      hostname: "example.com",
      status: "verified",
    });
    let index = 0;
    const identities = createIdentityService(db, { generateLocalPart: () => `local${index++}` });
    const apiKeys = createApiKeyService(db);
    return { db, identities, apiKeys };
  }

  async function callerFor(apiKeys: ReturnType<typeof createApiKeyService>, key: string) {
    const result = await apiKeys.authenticate(key);
    if (!result) throw new Error("key did not authenticate");
    return result.caller;
  }

  test("see only the identities they created; the user sees everything", async () => {
    const { identities, apiKeys } = await createContext();
    const agentA = await callerFor(
      apiKeys,
      (await apiKeys.create("user-1", { name: "A", scope: "own", expiresInDays: null })).key,
    );
    const agentB = await callerFor(
      apiKeys,
      (await apiKeys.create("user-1", { name: "B", scope: "own", expiresInDays: null })).key,
    );
    const human: Caller = sessionCaller("user-1");

    const fromA = await identities.create(agentA, { domainId: "domain-1", label: "A" });
    const fromHuman = await identities.create(human, { domainId: "domain-1", label: "Human" });

    expect(fromA.createdByApiKeyId).toBe(agentA.apiKeyId);
    expect((await identities.list(agentA)).map((row) => row.id)).toEqual([fromA.id]);
    expect(await identities.list(agentB)).toEqual([]);
    expect(await identities.list(human)).toHaveLength(2);

    await expect(identities.get(agentA, fromHuman.id)).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(identities.torch(agentB, fromA.id)).rejects.toMatchObject({ code: "not_found" });
  });

  test("revoking a key keeps its identities in the user's account", async () => {
    const { db, identities, apiKeys } = await createContext();
    const { apiKey: created, key } = await apiKeys.create("user-1", {
      name: "A",
      scope: "own",
      expiresInDays: null,
    });
    const agent = await callerFor(apiKeys, key);
    const record = await identities.create(agent, { domainId: "domain-1", label: "A" });

    await apiKeys.delete("user-1", created.id);

    const [row] = await db.select().from(identity);
    expect(row).toMatchObject({ id: record.id, createdByApiKeyId: null });
  });
});
