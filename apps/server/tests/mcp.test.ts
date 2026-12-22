import { describe, expect, test } from "bun:test";

import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

import { createApiKeyService } from "#modules/api-key/service";
import { createDomainService } from "#modules/domain/service";
import { createIdentityService } from "#modules/identity/service";
import { createMessageService } from "#modules/message/service";
import { sessionCaller } from "@nymveil/core";
import { domain, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

import { createTestApp } from "./_helpers";

async function createContext() {
  const db = await createTestDb();
  await db.insert(user).values({ id: "user-1", name: "Owner", email: "owner@example.com" });
  await db.insert(domain).values([
    { id: "domain-1", userId: "user-1", hostname: "example.com", status: "verified" },
    { id: "domain-2", userId: "user-1", hostname: "pending.test", status: "pending" },
  ]);
  let index = 0;
  const identities = createIdentityService(db, { generateLocalPart: () => `local${index++}` });
  const apiKeys = createApiKeyService(db);
  const app = createTestApp({
    apiKeys,
    identities,
    domains: createDomainService(db, {} as never),
    messages: createMessageService(db, {} as never),
    session: null,
  });
  return { app, apiKeys, identities };
}

async function connect(app: ReturnType<typeof createTestApp>, key: string) {
  const transport = new StreamableHTTPClientTransport(new URL("http://localhost/mcp"), {
    requestInit: { headers: { Authorization: `Bearer ${key}` } },
    // The client is typed with DOM fetch, the app with Workers types; same objects at runtime.
    fetch: async (input, init) => (await app.request(String(input), init as never)) as never,
  });
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(transport);
  return client;
}

function text(result: Awaited<ReturnType<Client["callTool"]>>) {
  const [block] = result.content as { type: string; text: string }[];
  return JSON.parse(block?.text ?? "null");
}

describe("MCP endpoint", () => {
  test("an own-scoped key creates and lists only its identities over MCP", async () => {
    const { app, apiKeys, identities } = await createContext();
    const { key } = await apiKeys.create("user-1", {
      name: "Agent",
      scope: "own",
      expiresInDays: null,
    });
    await identities.create(sessionCaller("user-1"), { domainId: "domain-1", label: "Human" });

    const client = await connect(app, key);

    const domains = text(await client.callTool({ name: "list_domains", arguments: {} }));
    expect(domains).toEqual({ domains: [{ id: "domain-1", hostname: "example.com" }] });

    const created = text(
      await client.callTool({ name: "create_identity", arguments: { label: "Sign-up" } }),
    );
    expect(created.identity.address).toBe("local1@example.com");

    const listed = text(await client.callTool({ name: "list_identities", arguments: {} }));
    expect(listed.identities.map((row: { address: string }) => row.address)).toEqual([
      "local1@example.com",
    ]);

    await client.close();
  });

  test("requires an API key", async () => {
    const { app } = await createContext();
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" });
    const headers = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };

    expect((await app.request("/mcp", { method: "POST", body, headers })).status).toBe(401);
    expect(
      (
        await app.request("/mcp", {
          method: "POST",
          body,
          headers: { ...headers, Authorization: "Bearer nv_wrong" },
        })
      ).status,
    ).toBe(401);
  });

  test("refuses a browser session, so no web page can drive it", async () => {
    const app = createTestApp();
    const response = await app.request("/mcp", {
      method: "POST",
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
    });
    expect(response.status).toBe(401);
  });
});
