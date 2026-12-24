import { afterEach, beforeEach, expect, test } from "bun:test";

import { user } from "@nymveil/db/schema/auth";
import { createTestDb } from "@nymveil/db/testing";

import { createTestAuth, webOrigin as origin } from "./_helpers";

const originalFetch = globalThis.fetch;
let verifications: unknown[];
let online: boolean;

beforeEach(() => {
  verifications = [];
  online = true;
  // Stands in for Cloudflare.
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    if (!online) throw new Error("offline");
    const body = JSON.parse(String(init?.body));
    verifications.push(body);
    return Response.json({ success: body.response === "good" });
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

async function createContext(turnstileSecretKey?: string) {
  const db = await createTestDb();
  const auth = createTestAuth({ db, turnstileSecretKey });

  const post = async (path: string, token?: string) => {
    const response = await auth.handler(
      new Request(`${origin}/api/auth${path}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin,
          ...(token && { "x-captcha-response": token }),
        },
        body: JSON.stringify({
          name: "Alice",
          email: "alice@example.com",
          password: "correct-horse-1",
        }),
      }),
    );
    return response.status;
  };
  const countUsers = async () => (await db.select().from(user)).length;

  return { post, countUsers };
}

test("creates an account only with a token Cloudflare accepts", async () => {
  const { post, countUsers } = await createContext("secret");

  expect(await post("/sign-up/email")).toBe(400);
  expect(await post("/sign-up/email", "bad")).toBe(403);
  expect(await countUsers()).toBe(0);

  expect(await post("/sign-up/email", "good")).toBe(200);
  expect(await countUsers()).toBe(1);
  expect(verifications).toEqual([
    { secret: "secret", response: "bad" },
    { secret: "secret", response: "good" },
  ]);
});

test("can't be avoided by writing the address differently", async () => {
  const { post, countUsers } = await createContext("secret");

  for (const path of [
    "/sign-up/email/",
    "//sign-up/email",
    "/sign-up//email",
    "/sign-up/%65mail",
    "/SIGN-UP/email",
    "/x/../sign-up/email",
    "/sign-up/email?x=1",
  ]) {
    expect(await post(path)).not.toBe(200);
  }
  expect(await countUsers()).toBe(0);
});

test("refuses sign-ups while Cloudflare can't be reached", async () => {
  const { post, countUsers } = await createContext("secret");
  online = false;

  expect(await post("/sign-up/email", "good")).toBe(500);
  expect(await countUsers()).toBe(0);
});

test("leaves signing in alone, and is off without a key", async () => {
  const guarded = await createContext("secret");
  await guarded.post("/sign-up/email", "good");
  expect(await guarded.post("/sign-in/email")).toBe(200);

  const open = await createContext();
  expect(await open.post("/sign-up/email")).toBe(200);
});
