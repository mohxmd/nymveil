import { describe, expect, test } from "bun:test";

import { eq } from "drizzle-orm";

import { createInboundRouting } from "#inbound/routing";
import { createApiKeyService } from "#modules/api-key/service";
import { createOperatorService } from "#modules/operator/service";
import { domain, identity, session, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

import { createTestApp, createTestAuth, webOrigin } from "./_helpers";

const operatorEmail = "operator@example.com";

async function createContext() {
  const db = await createTestDb();
  const apiKeys = createApiKeyService(db);
  const app = createTestApp({
    auth: createTestAuth({ db }),
    apiKeys,
    operator: createOperatorService(db),
    operatorEmail,
  });

  const send = async (method: string, path: string, headers = {}, body?: unknown) =>
    (await app.request(new URL(path, webOrigin).href, {
      method,
      headers: { "content-type": "application/json", origin: webOrigin, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    })) as unknown as Response;

  const signIn = (email: string) =>
    send("POST", "/api/auth/sign-in/email", {}, { email, password: "correct-horse-1" });

  async function signUp(email: string, emailVerified = true) {
    const response = await send(
      "POST",
      "/api/auth/sign-up/email",
      {},
      { name: "Someone", email, password: "correct-horse-1" },
    );
    const { user: created } = (await response.json()) as { user: { id: string } };
    await db.update(user).set({ emailVerified }).where(eq(user.id, created.id));
    const cookie = response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    return { id: created.id, cookie };
  }

  async function search(cookie: string, q: string) {
    const response = await send("GET", `/api/operator/accounts?q=${encodeURIComponent(q)}`, {
      cookie,
    });
    const { accounts } = (await response.json()) as { accounts: { email: string }[] };
    return accounts.map(({ email }) => email);
  }

  return { db, apiKeys, send, signIn, signUp, search };
}

describe("blocking an account", () => {
  test("ends its sessions, sign-in and API keys until it is unblocked", async () => {
    const { db, apiKeys, send, signIn, signUp } = await createContext();
    const operator = await signUp(operatorEmail);
    const ali = await signUp("ali@example.com");
    const { key } = await apiKeys.create(ali.id, {
      name: "Agent",
      scope: "all",
      expiresInDays: null,
    });
    const withKey = { authorization: `Bearer ${key}` };
    expect((await send("GET", "/api/me", withKey)).status).toBe(200);

    const blocked = await send("POST", `/api/operator/accounts/${ali.id}/block`, operator);
    expect(blocked.status).toBe(200);
    expect(await db.select().from(session).where(eq(session.userId, ali.id))).toEqual([]);
    expect((await send("GET", "/api/me", ali)).status).toBe(401);
    expect((await send("GET", "/api/me", withKey)).status).toBe(401);

    const refused = await signIn("ali@example.com");
    expect(refused.status).toBe(403);
    expect((await refused.json()) as unknown).toMatchObject({ code: "ACCOUNT_BLOCKED" });
    expect(await db.select().from(session).where(eq(session.userId, ali.id))).toEqual([]);
    expect((await send("GET", "/api/me", operator)).status).toBe(200);

    await send("POST", `/api/operator/accounts/${ali.id}/unblock`, operator);
    expect((await signIn("ali@example.com")).status).toBe(200);
    expect((await send("GET", "/api/me", withKey)).status).toBe(200);
  });

  test("tells only someone who knows the password", async () => {
    const { db, send, signUp } = await createContext();
    await signUp("ali@example.com");
    await db.update(user).set({ blockedAt: new Date() });

    const response = await send(
      "POST",
      "/api/auth/sign-in/email",
      {},
      { email: "ali@example.com", password: "a-wrong-password" },
    );
    expect(response.status).toBe(401);
  });

  test("drops new mail for its addresses, and finds the account by address or domain", async () => {
    const { db, send, signUp, search } = await createContext();
    const operator = await signUp(operatorEmail);
    const ali = await signUp("ali@example.com");
    await db.insert(domain).values({
      id: "domain-1",
      userId: ali.id,
      hostname: "ali.com",
      status: "verified",
    });
    await db.insert(identity).values({
      id: "identity-1",
      userId: ali.id,
      domainId: "domain-1",
      localPart: "hello",
      address: "hello@ali.com",
      label: "Shop",
    });

    for (const q of ["hello@ali.com", "ALI.com", "ali@ex"]) {
      expect(await search(operator.cookie, q)).toEqual(["ali@example.com"]);
    }
    expect(await search(operator.cookie, "ello@ali.com")).toEqual([]);

    await send("POST", `/api/operator/accounts/${ali.id}/block`, operator);
    expect(await createInboundRouting(db).route({ recipient: "hello@ali.com" })).toEqual({
      accepted: false,
      reason: "account_blocked",
    });
  });

  test("is only for the operator, who can't block themselves", async () => {
    const { send, signUp } = await createContext();
    const operator = await signUp(operatorEmail);
    const ali = await signUp("ali@example.com");

    expect((await send("GET", "/api/operator/accounts", ali)).status).toBe(404);
    for (const action of ["block", "unblock"]) {
      const path = `/api/operator/accounts/${operator.id}/${action}`;
      expect((await send("POST", path, ali)).status).toBe(404);
    }
    const self = await send("POST", `/api/operator/accounts/${operator.id}/block`, operator);
    expect(self.status).toBe(409);
    expect((await send("POST", "/api/operator/accounts/nobody/block", operator)).status).toBe(404);
  });

  test("doesn't trust an operator address that nobody verified", async () => {
    const { send, signUp } = await createContext();
    const impostor = await signUp(operatorEmail, false);
    expect((await send("GET", "/api/operator/accounts", impostor)).status).toBe(404);
  });
});
