import { expect, test } from "bun:test";

import { createAccountEmails } from "#modules/account/emails";
import { createAuth } from "@nymveil/auth";
import { session, user } from "@nymveil/db/schema/auth";
import { createTestDb } from "@nymveil/db/testing";
import { createEmails, type Email } from "@nymveil/email";

const origin = "http://localhost:5173";
const email = "alice@example.com";
const password = "correct-horse-1";

async function createContext({ sending = true } = {}) {
  const db = await createTestDb();
  const outbox: Email[] = [];
  const auth = createAuth({
    db,
    secret: "a-test-secret-with-at-least-32-characters",
    webOrigin: origin,
    emails: sending
      ? createAccountEmails(
          db,
          createEmails(async (message) => void outbox.push(message)),
        )
      : undefined,
  });

  const request = (path: string, init: RequestInit) =>
    auth.handler(new Request(new URL(path, origin), init));
  const post = (path: string, body: unknown, cookie = "") =>
    request(`/api/auth/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin, cookie },
      body: JSON.stringify(body),
    });

  async function signUp(address = email) {
    const response = await post("sign-up/email", {
      name: "<b>Win a prize</b>",
      email: address,
      password,
    });
    return response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
  }

  async function open(url: URL, cookie = "") {
    const response = await request(url.href, { headers: { cookie } });
    return response.headers.get("location");
  }

  const verified = async () => (await db.select().from(user))[0]?.emailVerified;
  const signIn = async (value: string) =>
    (await post("sign-in/email", { email, password: value })).status;

  return { db, outbox, post, signUp, open, verified, signIn };
}

function linkIn(message: Email | undefined): URL {
  const link = message?.text.match(/https?:\S+/)?.[0];
  if (!link) throw new Error("The email has no link.");
  expect(message?.html).toContain(`href="${link.replaceAll("&", "&amp;")}"`);
  return new URL(link);
}

test("a reset link changes the password once and signs out every device", async () => {
  const { db, outbox, post, signUp, signIn } = await createContext();
  await signUp();
  outbox.length = 0;

  expect((await post("request-password-reset", { email })).status).toBe(200);
  expect(outbox.map(({ to }) => to)).toEqual([email]);
  const link = linkIn(outbox[0]);
  expect(link.pathname).toBe("/reset-password");

  const token = link.hash.slice(1);
  expect((await post("reset-password", { token, newPassword: "new-password-1" })).status).toBe(200);
  expect(await db.select().from(session)).toEqual([]);
  expect(await signIn(password)).toBe(401);
  expect(await signIn("new-password-1")).toBe(200);

  expect((await post("reset-password", { token, newPassword: "new-password-2" })).status).toBe(400);
});

test("asking for a reset doesn't reveal whether the account exists", async () => {
  const { outbox, post, signUp } = await createContext();
  await signUp();
  outbox.length = 0;

  const known = await post("request-password-reset", { email });
  const unknown = await post("request-password-reset", { email: "nobody@example.com" });

  expect(unknown.status).toBe(known.status);
  expect(await unknown.text()).toBe(await known.text());
  expect(outbox).toHaveLength(1);
});

test("signing up sends a link that verifies the address", async () => {
  const { outbox, signUp, open, verified } = await createContext();
  const cookie = await signUp();

  expect(outbox).toHaveLength(1);
  expect(JSON.stringify(outbox[0])).not.toContain("prize");
  expect(await verified()).toBe(false);

  expect(await open(linkIn(outbox[0]), cookie)).toBe("/email-verified");
  expect(await verified()).toBe(true);
});

test("a verification link needs its own account to be signed in", async () => {
  const { outbox, signUp, open, verified } = await createContext();
  await signUp();
  const link = linkIn(outbox[0]);
  const otherCookie = await signUp("bob@example.com");

  for (const cookie of ["", otherCookie]) {
    expect(await open(link, cookie)).toBe(`${origin}/email-verified?error=SIGN_IN_REQUIRED`);
  }
  expect(await verified()).toBe(false);
});

test("a broken verification link is reported", async () => {
  const { outbox, signUp, open, verified } = await createContext();
  const cookie = await signUp();
  const link = linkIn(outbox[0]);
  link.searchParams.set("token", "broken");

  expect(await open(link, cookie)).toBe("/email-verified?error=INVALID_TOKEN");
  expect(await verified()).toBe(false);
});

test("one person gets at most five emails of a kind per day", async () => {
  const { outbox, post, signUp } = await createContext();
  const cookie = await signUp(); // Sends the first verification email.

  const statuses: number[] = [];
  for (let i = 0; i < 5; i++) {
    statuses.push((await post("send-verification-email", { email }, cookie)).status);
  }
  expect(statuses).toEqual([200, 200, 200, 200, 429]);
  expect(outbox).toHaveLength(5);

  outbox.length = 0;
  for (let i = 0; i < 7; i++) {
    // The answer never changes: that would reveal that the account exists.
    expect((await post("request-password-reset", { email })).status).toBe(200);
  }
  expect(outbox).toHaveLength(5);
});

test("signed-out visitors can't ask for a verification email", async () => {
  const { outbox, post, signUp } = await createContext();
  await signUp();
  outbox.length = 0;

  for (const address of [email, "nobody@example.com"]) {
    expect((await post("send-verification-email", { email: address })).status).toBe(401);
  }
  expect(outbox).toEqual([]);
});

test("without a sender, both features are off and signing up still works", async () => {
  const { outbox, post, signUp, signIn } = await createContext({ sending: false });
  const cookie = await signUp();

  expect(await signIn(password)).toBe(200);
  expect((await post("request-password-reset", { email })).status).toBe(400);
  expect((await post("send-verification-email", { email }, cookie)).status).toBe(400);
  expect(outbox).toEqual([]);
});
