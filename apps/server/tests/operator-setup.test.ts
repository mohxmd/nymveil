import { describe, expect, test } from "bun:test";

import { eq } from "drizzle-orm";

import { createApiKeyService } from "#modules/api-key/service";
import { createOperatorService } from "#modules/operator/service";
import { createOperatorSetup } from "#modules/operator/setup";
import { user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

import { createTestApp, createTestAuth, webOrigin } from "./_helpers";

const setupCode = "a-setup-code-for-tests";
const wrongCode = "not-the-setup-code-at-all";

async function createContext(options: { openSignUp?: boolean; setupCode?: string } = {}) {
  const db = await createTestDb();
  const operatorSetup = createOperatorSetup(db, { openSignUp: false, setupCode, ...options });
  const apiKeys = createApiKeyService(db);
  const app = createTestApp({
    auth: createTestAuth({ db, decideSignUp: operatorSetup.decideSignUp }),
    apiKeys,
    operator: createOperatorService(db),
    operatorSetup,
  });

  async function send(method: string, path: string, headers = {}, body?: unknown) {
    const response = (await app.request(new URL(path, webOrigin).href, {
      method,
      headers: { "content-type": "application/json", origin: webOrigin, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    })) as unknown as Response;
    const cookie = response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    return { status: response.status, body: await response.json<any>(), cookie };
  }

  const signUp = (email: string, code?: string, extra = {}) =>
    send("POST", "/api/auth/sign-up/email", code ? { "x-setup-code": code } : {}, {
      name: "Someone",
      email,
      password: "correct-horse-1",
      ...extra,
    });
  const signUpMode = async () => (await send("GET", "/api/sign-in-options")).body.signUp;
  const operators = async () =>
    (await db.select().from(user).where(eq(user.isOperator, true))).map(({ email }) => email);

  return { db, apiKeys, send, signUp, signUpMode, operators };
}

describe("the first account", () => {
  test("needs the setup code, runs this Nymveil, and closes sign-up", async () => {
    const { db, send, signUp, signUpMode, operators } = await createContext();
    expect(await signUpMode()).toBe("setup");

    for (const code of [undefined, wrongCode]) {
      expect(await signUp("mallory@example.com", code)).toMatchObject({
        status: 403,
        body: { code: "WRONG_SETUP_CODE" },
      });
    }
    expect(await db.select().from(user)).toEqual([]);

    const ali = await signUp("ali@example.com", setupCode);
    expect(ali.status).toBe(200);
    expect(await operators()).toEqual(["ali@example.com"]);
    const { cookie } = ali;
    expect((await send("GET", "/api/me", { cookie })).body.user.isOperator).toBe(true);
    expect((await send("GET", "/api/operator/accounts", { cookie })).status).toBe(200);

    expect(await signUpMode()).toBe("closed");
    // The same answer whether or not the address has an account.
    for (const email of ["ali@example.com", "sara@example.com"]) {
      expect(await signUp(email, setupCode)).toMatchObject({
        status: 403,
        body: { code: "SIGN_UP_CLOSED" },
      });
    }
    expect(await db.select().from(user)).toHaveLength(1);
  });

  test("can't be created while no code is set", async () => {
    const { signUp, db } = await createContext({ setupCode: "" });
    expect((await signUp("mallory@example.com")).status).toBe(403);
    expect((await signUp("mallory@example.com", " ")).status).toBe(403);
    expect(await db.select().from(user)).toEqual([]);
  });

  test("is only one, even when two people send the code at once", async () => {
    const { signUp, operators } = await createContext();
    await Promise.all([
      signUp("ali@example.com", setupCode),
      signUp("sara@example.com", setupCode),
    ]);
    expect(await operators()).toHaveLength(1);
  });
});

describe("open sign-up", () => {
  test("creates ordinary accounts, whatever they send", async () => {
    const { send, signUp, signUpMode, operators } = await createContext({ openSignUp: true });
    expect(await signUpMode()).toBe("open");

    const ali = await signUp("ali@example.com", setupCode);
    expect(ali.status).toBe(200);
    expect((await signUp("sara@example.com", undefined, { isOperator: true })).status).toBe(200);
    const { cookie } = ali;
    const update = await send("POST", "/api/auth/update-user", { cookie }, { isOperator: true });
    expect(update.status).toBe(400);
    expect(await operators()).toEqual([]);
  });

  test("lets one existing account become the operator with the code", async () => {
    const { send, signUp, operators } = await createContext({ openSignUp: true });
    const { cookie } = await signUp("ali@example.com");
    const sara = await signUp("sara@example.com");
    const claim = (cookie: string, code: string) =>
      send("POST", "/api/setup", { cookie }, { setupCode: code });

    expect((await claim("", setupCode)).status).toBe(401);
    expect((await claim(cookie, wrongCode)).status).toBe(400);
    expect((await send("GET", "/api/setup", { cookie })).body).toEqual({ needsOperator: true });

    expect((await claim(cookie, setupCode)).status).toBe(200);
    expect((await claim(sara.cookie, setupCode)).status).toBe(409);
    expect((await send("GET", "/api/setup", { cookie })).body).toEqual({ needsOperator: false });
    expect(await operators()).toEqual(["ali@example.com"]);
  });

  test("keeps API keys away from the setup", async () => {
    const { db, apiKeys, send, signUp, operators } = await createContext({ openSignUp: true });
    await signUp("ali@example.com");
    const [ali] = await db.select().from(user);
    const { key } = await apiKeys.create(ali!.id, {
      name: "Agent",
      scope: "all",
      expiresInDays: null,
    });
    const headers = { authorization: `Bearer ${key}` };
    expect((await send("POST", "/api/setup", headers, { setupCode })).status).toBe(403);
    expect(await operators()).toEqual([]);
  });
});
