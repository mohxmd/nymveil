import { describe, expect, test } from "bun:test";

import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

import { mcpAddress } from "#mcp";
import { createApiKeyService } from "#modules/api-key/service";
import { createConnectedAppService } from "#modules/connected-app/service";
import { createDomainService } from "#modules/domain/service";
import { createIdentityService } from "#modules/identity/service";
import { createMessageService } from "#modules/message/service";
import { createMcpTokenReader } from "@nymveil/auth/mcp";
import { sessionCaller } from "@nymveil/core";
import { domain, identity, oauthConsent, oauthRefreshToken, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

import { createTestApp, createTestAuth, webOrigin } from "./_helpers";

const resource = mcpAddress(webOrigin);
const redirectUri = "http://127.0.0.1:41999/callback";
const metadataUrl = "https://app.example/oauth/client.json";
const verifier = "a-code-verifier-that-is-at-least-43-characters-long";
const allScopes = "mail:own mail:all offline_access";

const mcpHeaders = {
  "content-type": "application/json",
  accept: "application/json, text/event-stream",
};

async function challengeFor(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Buffer.from(digest).toString("base64url");
}

async function createContext() {
  const db = await createTestDb();
  const auth = createTestAuth({
    db,
    mcp: {
      resource,
      fetchClientMetadata: async (url) => {
        if (String(url) !== metadataUrl) return new Response(null, { status: 404 });
        return Response.json({
          client_id: metadataUrl,
          client_name: "Verified app",
          redirect_uris: [redirectUri],
          grant_types: ["authorization_code", "refresh_token"],
          response_types: ["code"],
          token_endpoint_auth_method: "none",
          application_type: "native",
        });
      },
    },
  });
  let index = 0;
  const identities = createIdentityService(db, { generateLocalPart: () => `local${index++}` });
  const app = createTestApp({
    auth,
    apiKeys: createApiKeyService(db),
    connectedApps: createConnectedAppService(db, {
      readToken: createMcpTokenReader(auth, resource),
    }),
    identities,
    domains: createDomainService(db, {} as never),
    messages: createMessageService(db, {} as never),
  });

  const request = (path: string, init: RequestInit = {}) =>
    app.request(new URL(path, webOrigin).href, init as never) as unknown as Promise<Response>;
  const postJson = (path: string, body: unknown, cookie = "") =>
    request(path, {
      method: "POST",
      headers: { "content-type": "application/json", origin: webOrigin, cookie },
      body: JSON.stringify(body),
    });
  // Like an app that isn't a browser: no Origin, no cookies.
  const postForm = (path: string, body: Record<string, string>) =>
    request(path, { method: "POST", body: new URLSearchParams(body) });

  async function signUp(email = "alice@example.com") {
    const response = await postJson("/api/auth/sign-up/email", {
      name: "Alice",
      email,
      password: "correct-horse-1",
    });
    const { user: created } = (await response.json()) as { user: { id: string } };
    const cookie = response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    return { cookie, userId: created.id };
  }

  async function register(body: Record<string, unknown> = {}) {
    const response = await request("/api/auth/oauth2/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        client_name: "Desktop app",
        redirect_uris: [redirectUri],
        token_endpoint_auth_method: "none",
        ...body,
      }),
    });
    expect(response.status).toBe(201);
    return ((await response.json()) as { client_id: string }).client_id;
  }

  async function authorize(clientId: string, cookie = "", scope: string | null = allScopes) {
    const query = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: redirectUri,
      code_challenge: await challengeFor(verifier),
      code_challenge_method: "S256",
      state: "some-state",
      resource,
    });
    if (scope) query.set("scope", scope);
    const response = await request(`/api/auth/oauth2/authorize?${query}`, {
      headers: { cookie },
      redirect: "manual",
    });
    return new URL(response.headers.get("location") ?? "about:blank", webOrigin);
  }

  async function answer(page: URL, cookie: string, body: { accept: boolean; scope?: string }) {
    const response = await postJson(
      "/api/auth/oauth2/consent",
      { ...body, oauth_query: page.search.slice(1) },
      cookie,
    );
    if (!response.ok) return null;
    return new URL(((await response.json()) as { url: string }).url);
  }

  const exchange = (clientId: string, code: string) =>
    postForm("/api/auth/oauth2/token", {
      grant_type: "authorization_code",
      client_id: clientId,
      code,
      code_verifier: verifier,
      redirect_uri: redirectUri,
      resource,
    });

  const refresh = (clientId: string, token: string) =>
    postForm("/api/auth/oauth2/token", {
      grant_type: "refresh_token",
      client_id: clientId,
      refresh_token: token,
      resource,
    });

  /** Goes through the whole flow, as the user picks one of the two choices. */
  async function connectApp(clientId: string, cookie: string, access: "own" | "all") {
    const page = await authorize(clientId, cookie);
    const scope = access === "all" ? allScopes : "mail:own offline_access";
    const callback = await answer(page, cookie, { accept: true, scope });
    const response = await exchange(clientId, callback?.searchParams.get("code") ?? "");
    expect(response.status).toBe(200);
    return (await response.json()) as {
      access_token: string;
      refresh_token: string;
      scope: string;
    };
  }

  const callMcp = (token: string) =>
    request("/mcp", {
      method: "POST",
      headers: { ...mcpHeaders, authorization: `Bearer ${token}` },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });

  async function listApps(cookie: string) {
    const response = await request("/api/connected-apps", { headers: { cookie } });
    return ((await response.json()) as { connectedApps: { id: string }[] }).connectedApps;
  }

  return {
    db,
    identities,
    request,
    signUp,
    register,
    authorize,
    answer,
    exchange,
    refresh,
    connectApp,
    callMcp,
    listApps,
  };
}

type Context = Awaited<ReturnType<typeof createContext>>;

async function callTool(context: Context, token: string, name: string, args = {}) {
  const transport = new StreamableHTTPClientTransport(new URL(resource), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
    fetch: async (input, init) => (await context.request(String(input), init as never)) as never,
  });
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(transport);
  const result = await client.callTool({ name, arguments: args });
  await client.close();
  const [block] = result.content as { text: string }[];
  return JSON.parse(block?.text ?? "null");
}

describe("discovery", () => {
  test("a client without credentials is led from /mcp to the sign-in endpoints", async () => {
    const { request } = await createContext();
    const refused = await request("/mcp", { method: "POST", headers: mcpHeaders, body: "{}" });
    expect(refused.status).toBe(401);

    const challenge = refused.headers.get("www-authenticate") ?? "";
    expect(challenge).toContain('scope="mail:own mail:all"');
    const metadataAddress = challenge.match(/resource_metadata="([^"]+)"/)?.[1] ?? "";
    const metadata = (await (await request(metadataAddress)).json()) as Record<string, unknown>;
    expect(metadata).toMatchObject({
      resource,
      authorization_servers: [`${webOrigin}/api/auth`],
      scopes_supported: ["mail:own", "mail:all"],
    });

    const server = await request("/.well-known/oauth-authorization-server/api/auth");
    expect(await server.json()).toMatchObject({
      issuer: `${webOrigin}/api/auth`,
      authorization_endpoint: `${webOrigin}/api/auth/oauth2/authorize`,
      token_endpoint: `${webOrigin}/api/auth/oauth2/token`,
      registration_endpoint: `${webOrigin}/api/auth/oauth2/register`,
      client_id_metadata_document_supported: true,
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: expect.arrayContaining(["none"]),
    });
  });

  test("endpoints nothing uses are off", async () => {
    const { request, signUp } = await createContext();
    const { cookie } = await signUp();
    for (const path of ["token", "oauth2/get-clients", "oauth2/get-consents"]) {
      expect((await request(`/api/auth/${path}`, { headers: { cookie } })).status).toBe(404);
    }
  });
});

describe("connecting an app", () => {
  test("a signed-out user signs in first, and the request survives it", async () => {
    const { signUp, register, authorize, answer, exchange, callMcp } = await createContext();
    const clientId = await register();

    const loginPage = await authorize(clientId);
    expect(loginPage.pathname).toBe("/login");

    const { cookie } = await signUp();
    const callback = await answer(loginPage, cookie, { accept: true, scope: allScopes });
    expect(callback?.href).toStartWith(redirectUri);
    expect(callback?.searchParams.get("state")).toBe("some-state");

    const response = await exchange(clientId, callback?.searchParams.get("code") ?? "");
    const { access_token } = (await response.json()) as { access_token: string };
    expect((await callMcp(access_token)).status).toBe(200);
  });

  test("a changed or unsigned request is refused, and so is asking for more", async () => {
    const { db, signUp, register, authorize, answer } = await createContext();
    const { cookie } = await signUp();
    const page = await authorize(await register(), cookie, "mail:own");
    expect(page.pathname).toBe("/connect");

    const changed = new URL(page);
    changed.searchParams.set("redirect_uri", "http://127.0.0.1:1/other");
    expect(await answer(changed, cookie, { accept: true })).toBeNull();
    expect(await answer(page, "", { accept: true })).toBeNull();
    expect(await answer(page, cookie, { accept: true, scope: "mail:own mail:all" })).toBeNull();
    expect(await db.select().from(oauthConsent)).toEqual([]);
  });

  test("cancelling tells the app and connects nothing", async () => {
    const { signUp, register, authorize, answer, listApps } = await createContext();
    const { cookie } = await signUp();
    const callback = await answer(await authorize(await register(), cookie), cookie, {
      accept: false,
    });
    expect(callback?.searchParams.get("error")).toBe("access_denied");
    expect(await listApps(cookie)).toEqual([]);
  });

  test("an app that asks for nothing in particular still reaches the page", async () => {
    const { signUp, register, authorize } = await createContext();
    const { cookie } = await signUp();
    const page = await authorize(await register(), cookie, null);
    expect(page.pathname).toBe("/connect");
    expect(page.searchParams.get("scope")).toContain("mail:own");
  });

  test("an app that was allowed before still has to ask", async () => {
    const { signUp, register, authorize, connectApp } = await createContext();
    const { cookie } = await signUp();
    const clientId = await register();
    await connectApp(clientId, cookie, "all");
    expect((await authorize(clientId, cookie)).pathname).toBe("/connect");
  });

  test("only an app described on its own domain counts as verified", async () => {
    const { signUp, register, connectApp, listApps } = await createContext();
    const { cookie } = await signUp();
    await connectApp(metadataUrl, cookie, "all");
    await connectApp(await register({ client_name: "Verified app" }), cookie, "own");

    const apps = await listApps(cookie);
    expect(apps).toHaveLength(2);
    expect(apps).toContainEqual(
      expect.objectContaining({ name: "Verified app", verifiedHost: "app.example", scope: "all" }),
    );
    expect(apps).toContainEqual(
      expect.objectContaining({ name: "Verified app", verifiedHost: null, scope: "own" }),
    );
  });
});

describe("a connected app", () => {
  async function connectWithMail(access: "own" | "all") {
    const context = await createContext();
    const { cookie, userId } = await context.signUp();
    await context.db
      .insert(domain)
      .values({ id: "domain-1", userId, hostname: "example.com", status: "verified" });
    await context.identities.create(sessionCaller(userId), {
      domainId: "domain-1",
      label: "Private",
    });
    const clientId = await context.register();
    const tokens = await context.connectApp(clientId, cookie, access);
    return { ...context, cookie, userId, clientId, tokens, context };
  }

  const addresses = (result: { identities: { address: string }[] }) =>
    result.identities.map(({ address }) => address).sort();

  test("by default sees only the addresses it creates", async () => {
    const { context, db, clientId, tokens } = await connectWithMail("own");
    const token = tokens.access_token;

    expect(addresses(await callTool(context, token, "list_identities"))).toEqual([]);
    await callTool(context, token, "create_identity", { label: "Sign-up" });
    expect(addresses(await callTool(context, token, "list_identities"))).toEqual([
      "local1@example.com",
    ]);
    expect(await db.select().from(identity)).toContainEqual(
      expect.objectContaining({ createdByClientId: clientId, messageRetentionHours: 24 }),
    );
  });

  test("shares nothing with the same app of another user", async () => {
    const { context, db, clientId, tokens, signUp, connectApp } = await connectWithMail("own");
    await callTool(context, tokens.access_token, "create_identity", { label: "Sign-up" });

    const bob = await signUp("bob@example.com");
    const { access_token } = await connectApp(clientId, bob.cookie, "all");
    expect(addresses(await callTool(context, access_token, "list_identities"))).toEqual([]);
    expect(await db.select().from(user)).toHaveLength(2);
  });

  test("sees everything only when allowed, until the user narrows it", async () => {
    const { context, cookie, clientId, tokens, connectApp } = await connectWithMail("all");
    const seen = () => callTool(context, tokens.access_token, "list_identities");
    expect(addresses(await seen())).toEqual(["local0@example.com"]);

    await connectApp(clientId, cookie, "own");
    expect(addresses(await seen())).toEqual([]);
  });

  test("can use nothing but MCP", async () => {
    const { request, tokens } = await connectWithMail("all");
    for (const path of ["/api/me", "/api/messages", "/api/connected-apps", "/api/api-keys"]) {
      const response = await request(path, {
        headers: { authorization: `Bearer ${tokens.access_token}` },
      });
      expect(response.status).toBe(401);
    }
  });

  test("stays connected with its refresh token", async () => {
    const { refresh, callMcp, clientId, tokens } = await connectWithMail("own");
    const response = await refresh(clientId, tokens.refresh_token);
    const renewed = (await response.json()) as { access_token: string; scope: string };
    expect(renewed.scope).not.toContain("mail:all");
    expect((await callMcp(renewed.access_token)).status).toBe(200);
  });

  test("loses access the moment it is disconnected, for good", async () => {
    const { db, request, refresh, callMcp, listApps, connectApp, cookie, clientId, tokens } =
      await connectWithMail("all");
    const [app] = await listApps(cookie);

    const response = await request(`/api/connected-apps/${app?.id}`, {
      method: "DELETE",
      headers: { cookie, origin: webOrigin },
    });
    expect(response.status).toBe(200);
    expect(await listApps(cookie)).toEqual([]);

    const refused = await callMcp(tokens.access_token);
    expect(refused.status).toBe(401);
    expect(refused.headers.get("www-authenticate")).toContain('error="invalid_token"');
    expect((await refresh(clientId, tokens.refresh_token)).status).toBe(400);
    expect(await db.select().from(oauthRefreshToken)).toEqual([]);

    // Tokens only record whole seconds.
    await Bun.sleep(1000);
    const again = await connectApp(clientId, cookie, "all");
    expect((await callMcp(tokens.access_token)).status).toBe(401);
    expect((await callMcp(again.access_token)).status).toBe(200);
  });

  test("stops working while the account is blocked", async () => {
    const { db, callMcp, tokens } = await connectWithMail("all");
    expect((await callMcp(tokens.access_token)).status).toBe(200);

    await db.update(user).set({ blockedAt: new Date() });
    expect((await callMcp(tokens.access_token)).status).toBe(401);

    await db.update(user).set({ blockedAt: null });
    expect((await callMcp(tokens.access_token)).status).toBe(200);
  });

  test("can't be disconnected by someone else", async () => {
    const { request, listApps, signUp, cookie } = await connectWithMail("own");
    const [app] = await listApps(cookie);
    const bob = await signUp("bob@example.com");
    const response = await request(`/api/connected-apps/${app?.id}`, {
      method: "DELETE",
      headers: { cookie: bob.cookie, origin: webOrigin },
    });
    expect(response.status).toBe(404);
    expect(await listApps(cookie)).toHaveLength(1);
  });

  test("goes away with the account", async () => {
    const { db, callMcp, userId, tokens } = await connectWithMail("own");
    await db.delete(user);
    expect((await callMcp(tokens.access_token)).status).toBe(401);
    expect(await db.select().from(oauthConsent)).toEqual([]);
    expect(userId).toBeTruthy();
  });
});
