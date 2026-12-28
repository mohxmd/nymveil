import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import type { AuthConfig, SocialProvider } from "@nymveil/auth";
import { account, session, user } from "@nymveil/db/schema/auth";
import { createTestDb } from "@nymveil/db/testing";

import { createTestAuth, webOrigin as origin } from "./_helpers";

const password = "correct-horse-1";
const app = { clientId: "id", clientSecret: "secret" };

const originalFetch = globalThis.fetch;
let email: string;
let emailVerified: boolean;

beforeEach(() => {
  email = "alice@example.com";
  emailVerified = true;
  // Stands in for GitHub and Discord.
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = decodeURIComponent(String(input instanceof Request ? input.url : input));
    if (url.includes("token")) {
      return Response.json({ access_token: "provider-token", token_type: "bearer" });
    }
    if (url.endsWith("/user/emails")) {
      return Response.json([{ email, primary: true, verified: emailVerified }]);
    }
    if (url === "https://api.github.com/user") {
      return Response.json({ id: 1, login: "alice", name: "Alice", email: null });
    }
    if (url === "https://discord.com/api/users/@me") {
      return Response.json({
        id: "80351110224678912",
        username: "alice",
        avatar: null,
        discriminator: "0",
        email,
        verified: emailVerified,
      });
    }
    throw new Error(`Unexpected request to ${url}`);
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

const cookiesOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");

async function createContext(
  social: AuthConfig["social"],
  decideSignUp?: AuthConfig["decideSignUp"],
) {
  const db = await createTestDb();
  const auth = createTestAuth({
    db,
    social,
    decideSignUp,
  });

  const post = (path: string, body: unknown, cookie = "") =>
    auth.handler(
      new Request(`${origin}/api/auth/${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", origin, cookie },
        body: JSON.stringify(body),
      }),
    );

  async function start(provider: SocialProvider) {
    const response = await post("sign-in/social", {
      provider,
      callbackURL: "/inbox",
      errorCallbackURL: "/login",
    });
    const { url } = await response.json<{ url: string }>();
    return { url: new URL(url), cookie: cookiesOf(response) };
  }

  async function finish(provider: SocialProvider, state: string, cookie: string) {
    const response = await auth.handler(
      new Request(`${origin}/api/auth/callback/${provider}?code=code&state=${state}`, {
        headers: { cookie },
      }),
    );
    return { location: response.headers.get("location"), cookie: cookiesOf(response) };
  }

  async function signInWith(provider: SocialProvider) {
    const { url, cookie } = await start(provider);
    return finish(provider, url.searchParams.get("state") ?? "", cookie);
  }

  return { db, post, start, finish, signInWith };
}

const both = { github: app, discord: app };

describe("social sign-in", () => {
  test("creates an account, returns to the web app, and keeps no provider tokens", async () => {
    const { db, start, finish } = await createContext(both);

    const { url, cookie } = await start("github");
    expect(url.origin).toBe("https://github.com");
    expect(url.searchParams.get("redirect_uri")).toBe(`${origin}/api/auth/callback/github`);

    const result = await finish("github", url.searchParams.get("state") ?? "", cookie);
    expect(result.location).toBe("/inbox");
    expect(result.cookie).toContain("session_token");
    expect(await db.select().from(user)).toMatchObject([
      { name: "Alice", email: "alice@example.com", emailVerified: true },
    ]);
    expect(await db.select().from(account)).toMatchObject([
      { providerId: "github", accessToken: null, refreshToken: null, idToken: null },
    ]);
  });

  test("refuses a sign-in that another browser started", async () => {
    const { db, start, finish } = await createContext(both);
    const { url } = await start("github");

    const result = await finish("github", url.searchParams.get("state") ?? "", "");
    expect(result.location).toStartWith("/login?error=");
    expect(await db.select().from(session)).toEqual([]);
  });

  test("never joins an account whose email was not verified", async () => {
    const { db, post, signInWith } = await createContext(both);
    // Anyone can register with somebody else's address.
    await post("sign-up/email", { name: "Mallory", email, password });

    const result = await signInWith("github");
    expect(result.location).toBe("/login?error=account_not_linked");
    expect(result.cookie).not.toContain("session_token");
    expect(await db.select().from(account)).toMatchObject([{ providerId: "credential" }]);
  });

  test("turns away a blocked account", async () => {
    const { db, signInWith } = await createContext(both);
    await signInWith("github");
    await db.delete(session);
    await db.update(user).set({ blockedAt: new Date() });

    const result = await signInWith("github");
    expect(result.location).toStartWith("/login?error=ACCOUNT_BLOCKED&");
    expect(result.cookie).not.toContain("session_token");
    expect(await db.select().from(session)).toEqual([]);
  });

  test("can't create an account while sign-up is closed, but still signs in", async () => {
    let closed = true;
    const { db, signInWith } = await createContext(both, async () => (closed ? "closed" : "user"));

    const refused = await signInWith("github");
    expect(refused.location).toStartWith("/login?error=SIGN_UP_CLOSED");
    expect(refused.cookie).not.toContain("session_token");
    expect(await db.select().from(user)).toEqual([]);

    closed = false;
    await signInWith("github");
    closed = true;
    expect((await signInWith("github")).location).toBe("/inbox");
  });

  test("joins providers that both verified the same email, but not an unverified one", async () => {
    const { db, signInWith } = await createContext(both);
    await signInWith("github");

    emailVerified = false;
    expect((await signInWith("discord")).location).toBe("/login?error=account_not_linked");

    emailVerified = true;
    expect((await signInWith("discord")).location).toBe("/inbox");
    expect(await db.select().from(user)).toHaveLength(1);
    expect(await db.select().from(account)).toHaveLength(2);
  });

  test("offers only configured providers", async () => {
    const { post } = await createContext({ github: app });
    const response = await post("sign-in/social", { provider: "discord", callbackURL: "/inbox" });
    expect(response.status).toBe(404);
  });

  test("without a password, deleting the account needs a recent sign-in", async () => {
    const { db, post, signInWith } = await createContext(both);
    const { cookie } = await signInWith("github");

    await db.update(session).set({ createdAt: new Date(Date.now() - 11 * 60 * 1000) });
    const refused = await post("delete-user", {}, cookie);
    expect(refused.status).toBe(400);
    expect(await refused.json<unknown>()).toMatchObject({ code: "RECENT_SIGN_IN_REQUIRED" });

    const again = await signInWith("github");
    expect((await post("delete-user", {}, again.cookie)).status).toBe(200);
    expect(await db.select().from(user)).toEqual([]);
  });
});
