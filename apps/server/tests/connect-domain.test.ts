import { describe, expect, test } from "bun:test";

import { createMailRouting } from "#modules/domain/cloudflare";
import { createDomainService } from "#modules/domain/service";
import { domain, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

import { createTestApp } from "./_helpers";

const accountId = "a".repeat(32);
const zoneId = "b".repeat(32);
const token = "cf-token-for-tests-1234567890";
const ourRule = { enabled: true, actions: [{ type: "worker", value: ["nymveil-server"] }] };

type Failure = { status: number; code: number };

/** Stands in for Cloudflare's API. */
function createFakeCloudflare() {
  const state = {
    zones: [{ id: zoneId, name: "ali.com", status: "active", account: { id: accountId } }],
    routing: { enabled: false, status: "unconfigured" },
    rule: { enabled: false, actions: [{ type: "drop" }] } as Record<string, unknown>,
    fail: {} as Record<string, Failure>,
    offline: false,
    calls: [] as string[],
  };
  const routing = `/zones/${zoneId}/email/routing`;

  async function fetcher(url: string, init: RequestInit): Promise<Response> {
    const { origin, pathname, searchParams } = new URL(url);
    const path = pathname.replace("/client/v4", "");
    const call = `${init.method} ${path.replace(routing, "")}`;
    state.calls.push(call);
    if (state.offline) throw new Error("offline");
    expect(origin).toBe("https://api.cloudflare.com");
    expect(new Headers(init.headers).get("authorization")).toBe(`Bearer ${token}`);

    const failure = state.fail[call];
    if (failure) {
      const { status, code } = failure;
      return Response.json({ success: false, errors: [{ code, message: "no" }] }, { status });
    }
    const reply = (result: unknown) => Response.json({ success: true, errors: [], result });

    if (call === "GET /zones") {
      return reply(state.zones.filter(({ name }) => name === searchParams.get("name")));
    }
    if (call === "GET ") return reply(state.routing);
    if (call === "POST /dns") return reply((state.routing = { enabled: true, status: "ready" }));
    if (call === "GET /rules/catch_all") return reply(state.rule);
    if (call === "PUT /rules/catch_all") {
      return reply((state.rule = JSON.parse(String(init.body))));
    }
    throw new Error(`Unexpected call: ${call}`);
  }
  return { state, fetcher };
}

async function createContext(options: { deployed?: boolean } = {}) {
  const db = await createTestDb();
  await db.insert(user).values([
    { id: "user-1", name: "Ali", email: "ali@example.com" },
    { id: "user-2", name: "Sara", email: "sara@example.com" },
  ]);
  await db.insert(domain).values([
    { id: "ali", userId: "user-1", hostname: "ali.com", verificationTokenHash: "hash" },
    { id: "sara", userId: "user-2", hostname: "sara.com" },
  ]);
  const cloudflare = createFakeCloudflare();
  const app = createTestApp({
    domains: createDomainService(db, {
      resolveTxt: async () => [],
      messageBucket: { delete: async () => {} },
      routeMail: createMailRouting({
        ...(options.deployed !== false && { accountId, workerName: "nymveil-server" }),
        fetcher: cloudflare.fetcher,
      }),
    }),
  });

  async function connect(body: object = {}, id = "ali") {
    const response = await app.request(`/api/domains/${id}/cloudflare`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, ...body }),
    });
    const text = await response.text();
    expect(text).not.toContain(token);
    return { status: response.status, body: JSON.parse(text) };
  }
  const row = async () => (await db.select().from(domain)).find(({ id }) => id === "ali")!;
  return { ...cloudflare, connect, row };
}

describe("connecting a domain with a Cloudflare token", () => {
  test("turns on Email Routing, sends all mail here, and verifies the domain", async () => {
    const { state, connect, row } = await createContext();

    expect(await connect()).toEqual({
      status: 200,
      body: { connected: true, existingRule: null },
    });
    expect(state.calls).toEqual([
      "GET /zones",
      "GET ",
      "POST /dns",
      "GET /rules/catch_all",
      "PUT /rules/catch_all",
    ]);
    expect(state.rule).toMatchObject({ ...ourRule, matchers: [{ type: "all" }] });
    expect(await row()).toMatchObject({
      status: "verified",
      verificationTokenHash: null,
      connectedAt: expect.any(Date),
    });
    expect(JSON.stringify(await row())).not.toContain(token);
  });

  test("changes nothing when it is already set up", async () => {
    const { state, connect } = await createContext();
    state.routing = { enabled: true, status: "ready" };
    state.rule = ourRule;

    expect((await connect()).body.connected).toBe(true);
    expect(state.calls.every((call) => call.startsWith("GET"))).toBe(true);
  });

  test("replaces an existing rule only when asked to", async () => {
    const { state, connect, row } = await createContext();
    state.routing = { enabled: true, status: "ready" };
    const rule = { enabled: true, actions: [{ type: "forward", value: ["ali@example.com"] }] };
    state.rule = rule;

    expect(await connect()).toEqual({
      status: 200,
      body: { connected: false, existingRule: { action: "forward", target: "ali@example.com" } },
    });
    expect(state.rule).toBe(rule);
    expect((await row()).status).toBe("pending");

    expect((await connect({ replaceRule: true })).body.connected).toBe(true);
    expect(state.rule).toMatchObject(ourRule);
  });

  test("never verifies a domain that the token doesn't prove", async () => {
    const { state, connect, row } = await createContext();
    const [zone] = state.zones;

    state.zones = [];
    expect((await connect()).status).toBe(400);
    state.zones = [{ ...zone!, name: "notali.com" }];
    expect((await connect()).status).toBe(400);
    // Added to someone's account, but its nameservers point elsewhere.
    state.zones = [{ ...zone!, status: "pending" }];
    expect((await connect()).status).toBe(409);
    state.zones = [{ ...zone!, account: { id: "c".repeat(32) } }];
    expect((await connect()).body.error.message).toContain("another Cloudflare account");
    expect(state.calls.every((call) => call === "GET /zones")).toBe(true);

    // It may read, but not change anything.
    state.zones = [zone!];
    state.routing = { enabled: true, status: "ready" };
    state.fail = { "PUT /rules/catch_all": { status: 403, code: 10000 } };
    const refused = await connect();
    expect(refused.status).toBe(400);
    expect(refused.body.error.message).toContain("Email Routing Rules: Edit");

    expect(await row()).toMatchObject({ status: "pending", connectedAt: null });
  });

  test("leaves a domain alone that gets its mail somewhere else", async () => {
    const { state, connect, row } = await createContext();
    state.fail = { "POST /dns": { status: 409, code: 2008 } };

    const refused = await connect();
    expect(refused.status).toBe(409);
    expect(refused.body.error.message).toContain("already gets its mail somewhere else");
    expect((await row()).status).toBe("pending");
  });

  test("says so when Cloudflare can't be used", async () => {
    const { state, connect } = await createContext();
    state.fail = { "POST /dns": { status: 500, code: 1234 } };
    expect((await connect()).body.error.message).toContain("error 1234");
    state.offline = true;
    expect((await connect()).status).toBe(503);

    const local = await createContext({ deployed: false });
    expect((await local.connect()).status).toBe(503);
    expect(local.state.calls).toEqual([]);
  });

  test("works only on your own domain, with something that can be a token", async () => {
    const { state, connect } = await createContext();
    expect((await connect({}, "sara")).status).toBe(404);
    expect((await connect({ token: "bad token\r\nx-evil: 1, and long enough" })).status).toBe(400);
    expect(state.calls).toEqual([]);
  });
});
