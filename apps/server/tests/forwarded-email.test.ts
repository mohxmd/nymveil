import { beforeEach, describe, expect, test } from "bun:test";

import { createInboundPipeline } from "#inbound";
import { MAX_MESSAGE_BYTES } from "#inbound/parser";
import { createDestinationCredentialStore } from "#modules/destination/credentials";
import { createDomainService } from "#modules/domain/service";
import { createIdentityService } from "#modules/identity/service";
import { sessionCaller } from "@nymveil/core";
import { domain, message, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

import { createTestApp } from "./_helpers";

const encryptionKey = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const raw = [
  "From: Shop <orders@shop.test>",
  "To: hello@ali.test",
  "Subject: Your code",
  "Message-ID: <1@shop.test>",
  "",
  "Your code is 481920.",
].join("\r\n");

async function setup(
  maxInboundPerDay: number | null = null,
  maxStorageBytes: number | null = null,
) {
  const db = await createTestDb();
  await db.insert(user).values([
    { id: "user-1", name: "Ali", email: "ali@example.com" },
    { id: "user-2", name: "Bob", email: "bob@example.com" },
  ]);
  await db.insert(domain).values([
    { id: "ali", userId: "user-1", hostname: "ali.test", status: "verified" },
    { id: "pending", userId: "user-1", hostname: "pending.test", status: "pending" },
    { id: "bob", userId: "user-2", hostname: "bob.test", status: "verified" },
  ]);

  const domains = createDomainService(db, {
    routeMail: async () => null,
    messageBucket: { delete: async () => {} },
    resolveTxt: async () => [],
  });
  const identities = createIdentityService(db);
  const stored: string[] = [];
  const limitedKeys: string[] = [];
  let allowed = true;
  const app = createTestApp({
    domains,
    inboundEmail: createInboundPipeline({
      db,
      credentials: createDestinationCredentialStore(db, encryptionKey),
      messageBucket: {
        put: async (key: string) => void stored.push(key),
        delete: async () => {},
      } as never,
      messageEncryptionKey: encryptionKey,
      maxInboundPerDay,
      maxStorageBytes,
    }),
    apiRateLimiter: {
      limit: async ({ key }) => {
        limitedKeys.push(key);
        return { success: allowed };
      },
    },
  });

  await identities.create(sessionCaller("user-1"), {
    domainId: "ali",
    label: "Hello",
    name: "hello",
  });

  return {
    app,
    domains,
    stored,
    limitedKeys,
    refuseRequests: () => (allowed = false),
    messages: () => db.select().from(message),
    deliver: (key: string | null, headers: Record<string, string> = {}, body: string = raw) =>
      app.request("/api/inbound", {
        method: "POST",
        headers: {
          "content-type": "message/rfc822",
          "x-email-from": "bounce@shop.test",
          "x-email-to": "hello@ali.test",
          "x-email-size": String(body.length),
          ...(key && { authorization: `Bearer ${key}` }),
          ...headers,
        },
        body,
      }),
  };
}

let context: Awaited<ReturnType<typeof setup>>;
let key: string;

beforeEach(async () => {
  context = await setup();
  key = await context.domains.createForwardingKey("user-1", "ali");
});

describe("forwarded email", () => {
  test("lands in the inbox, once", async () => {
    expect((await context.deliver(key)).status).toBe(202);
    expect((await context.deliver(key)).status).toBe(202);

    expect(await context.messages()).toMatchObject([
      { userId: "user-1", fromAddress: "orders@shop.test", subject: "Your code" },
    ]);
    expect(context.stored).toHaveLength(1);
    expect(context.limitedKeys).toEqual(["inbound:domain:ali", "inbound:domain:ali"]);
  });

  test("needs a valid key; a session or API key is not enough", async () => {
    for (const wrong of [null, "nvf_wrong", `nvf_${"a".repeat(43)}`, `nv_${"a".repeat(43)}`]) {
      expect((await context.deliver(wrong)).status).toBe(401);
    }
    expect(await context.messages()).toHaveLength(0);
  });

  test("a key works only for its own domain", async () => {
    const bobs = await context.domains.createForwardingKey("user-2", "bob");

    expect((await context.deliver(bobs)).status).toBe(403);
    for (const to of ["hello@sub.ali.test", "hello@ali.test@bob.test", "ali.test@"]) {
      expect((await context.deliver(key, { "x-email-to": to })).status).toBe(403);
    }
    expect(await context.messages()).toHaveLength(0);
  });

  test("doesn't tell whether an address exists", async () => {
    const known = await context.deliver(key);
    const unknown = await context.deliver(key, { "x-email-to": "nobody@ali.test" });
    expect([unknown.status, await unknown.text()]).toEqual([known.status, await known.text()]);

    const size = { "x-email-size": String(MAX_MESSAGE_BYTES + 1) };
    for (const to of ["hello@ali.test", "nobody@ali.test"]) {
      expect((await context.deliver(key, { ...size, "x-email-to": to })).status).toBe(413);
    }
  });

  test("doesn't trust the size it is told", async () => {
    const huge = `${raw}${"a".repeat(MAX_MESSAGE_BYTES)}`;
    expect((await context.deliver(key, { "x-email-size": "10" }, huge)).status).toBe(202);
    expect(await context.messages()).toHaveLength(0);
  });

  test("refuses a broken envelope", async () => {
    for (const [name, value] of [
      ["x-email-to", ""],
      ["x-email-to", "%"],
      ["x-email-from", "a%0Ab@shop.test"],
      ["x-email-size", "many"],
    ] as const) {
      expect((await context.deliver(key, { [name]: value })).status).toBe(400);
    }
    expect((await context.deliver(key, { "x-email-from": "" })).status).toBe(202);
  });

  test("over the daily limit, mail is refused for good until the next day", async () => {
    context = await setup(2);
    key = await context.domains.createForwardingKey("user-1", "ali");
    const send = (id: number) => context.deliver(key, {}, raw.replace("<1@", `<${id}@`));

    // Unknown addresses don't count.
    await context.deliver(key, { "x-email-to": "nobody@ali.test" });
    expect([(await send(1)).status, (await send(2)).status]).toEqual([202, 202]);

    const refused = await send(3);
    expect(refused.status).toBe(403);
    expect(await refused.json<unknown>()).toMatchObject({ error: { code: "quota_exceeded" } });
    expect(await context.messages()).toHaveLength(2);
  });

  test("mail that doesn't fit is refused, whatever size the Worker claims", async () => {
    context = await setup(null, raw.length * 2 + 10);
    key = await context.domains.createForwardingKey("user-1", "ali");
    const send = (id: number, message = raw) =>
      context.deliver(key, { "x-email-size": "1" }, message.replace("<1@", `<${id}@`));

    expect([(await send(1)).status, (await send(2)).status]).toEqual([202, 202]);
    const refused = await send(3);
    expect(refused.status).toBe(403);
    expect(await refused.json<unknown>()).toMatchObject({ error: { code: "quota_exceeded" } });
    expect(await context.messages()).toHaveLength(2);
    expect(context.stored).toHaveLength(2);

    // The sender's server may repeat one that is already stored.
    expect((await send(2)).status).toBe(202);
  });

  test("a full rate limit asks the Worker to come back", async () => {
    context.refuseRequests();
    const response = await context.deliver(key);
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
  });
});

describe("forwarding keys", () => {
  test("a new key replaces the old one, and removing it stops delivery", async () => {
    const replaced = await context.domains.createForwardingKey("user-1", "ali");
    expect((await context.deliver(key)).status).toBe(401);
    expect((await context.deliver(replaced)).status).toBe(202);

    await context.domains.deleteForwardingKey("user-1", "ali");
    expect((await context.deliver(replaced)).status).toBe(401);
  });

  test("are for verified domains of the user only, and never listed", async () => {
    const post = (id: string) =>
      context.app.request(`/api/domains/${id}/forwarding-key`, { method: "POST" });

    expect((await post("pending")).status).toBe(409);
    expect((await post("bob")).status).toBe(404);
    const created = await post("ali");
    expect(created.status).toBe(201);
    const { forwardingKey } = await created.json<{ forwardingKey: string }>();
    expect((await context.deliver(forwardingKey)).status).toBe(202);

    const response = await context.app.request("/api/domains");
    const { domains } = await response.json<{ domains: Record<string, unknown>[] }>();
    expect(domains.map((item) => [item.hostname, item.hasForwardingKey])).toEqual([
      ["ali.test", true],
      ["pending.test", false],
    ]);
    expect(JSON.stringify(domains)).not.toContain("Hash");
  });
});

describe("last mail", () => {
  const lastMail = async () =>
    (await context.domains.list("user-1")).map((item) => [item.hostname, item.lastMailAt]);

  test("is empty until mail arrives, even for an address that doesn't exist", async () => {
    expect(await lastMail()).toEqual([
      ["ali.test", null],
      ["pending.test", null],
    ]);

    await context.deliver(key, { "x-email-to": "nobody@ali.test" });
    expect(await lastMail()).toEqual([
      ["ali.test", expect.any(Date)],
      ["pending.test", null],
    ]);
  });

  test("ignores refused mail", async () => {
    await context.deliver("nvf_wrong");
    await context.deliver(key, { "x-email-to": "hello@pending.test" });
    expect(await lastMail()).toEqual([
      ["ali.test", null],
      ["pending.test", null],
    ]);
  });
});
