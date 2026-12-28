import { describe, expect, test } from "bun:test";

import { eq } from "drizzle-orm";
import PostalMime from "postal-mime";

import { createInboundMessageStore } from "#inbound/messages";
import type { SendingLimits } from "#outbound/sending-quota";
import { noSharedDomains, sessionCaller, type SharedDomainPolicy } from "@nymveil/core";
import { domain, identity, message, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";
import { EmailRefusedError, type PersonalEmail } from "@nymveil/email/personal";

import { createReplyService } from "./reply";
import { createMessageService } from "./service";

const now = new Date("2026-12-26T12:00:00.000Z");
const caller = sessionCaller("ali");
const ali = {
  id: "ali",
  name: "Ali",
  email: "ali@example.com",
  emailVerified: true,
  isOperator: false,
  createdAt: now,
  updatedAt: now,
};
const input = { id: "0b0e7a5e-3c52-4a53-9d0c-6f1f0f7f2a11", text: "Yes, it is.\nAli – ✓" };

async function createContext(
  headers: string[] = [],
  limits: SendingLimits = { maxPerDay: null, maxSharedPerDay: null },
  sharedDomains: SharedDomainPolicy = noSharedDomains,
) {
  const db = await createTestDb();
  const encryptionKey = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const objects = new Map<string, Uint8Array>();
  const bucket = {
    async put(key: string, value: Uint8Array) {
      objects.set(key, value);
    },
    async get(key: string) {
      const value = objects.get(key);
      return value ? { arrayBuffer: async () => new Uint8Array(value).buffer } : null;
    },
    async delete(keys: string | string[]) {
      for (const key of [keys].flat()) objects.delete(key);
    },
  };

  await db.insert(user).values(ali);
  await db
    .insert(domain)
    .values({ id: "domain-1", userId: "ali", hostname: "ali.com", status: "verified" });
  await db.insert(identity).values({
    id: "identity-1",
    userId: "ali",
    domainId: "domain-1",
    localPart: "hello",
    address: "hello@ali.com",
    label: "Private label",
    messageRetentionHours: 24,
  });

  const raw = new TextEncoder().encode(
    [
      "From: Sara <sara@shop.test>",
      "To: hello@ali.com",
      "Subject: Is it open?",
      "Message-ID: <2@shop.test>",
      "References: <1@shop.test>",
      ...headers,
      "",
      "Is the shop open?",
    ].join("\r\n"),
  );
  await createInboundMessageStore({ db, bucket, encryptionKey, generateId: () => "m1" }).save({
    eventId: "event-1",
    userId: "ali",
    identityId: "identity-1",
    messageRetentionHours: 24,
    receivedAt: now,
    email: {
      raw,
      from: "sara@shop.test",
      to: ["hello@ali.com"],
      subject: "Is it open?",
      messageId: "<2@shop.test>",
      inReplyTo: null,
      preview: "Is the shop open?",
      verificationCode: null,
      attachmentCount: 0,
    },
  });

  const sent: PersonalEmail[] = [];
  const provider = {
    send: async (email: PersonalEmail): Promise<string | null> => `id-${sent.push(email)}`,
  };
  const messages = createMessageService(db, { bucket, encryptionKey, now: () => now });
  const replies = createReplyService(db, {
    messages,
    bucket,
    encryptionKey,
    sendEmail: (email) => provider.send(email),
    sendingDomains: new Set(["ali.com"]),
    accountCanSend: ({ id }) => id === "ali",
    limits,
    sharedDomains,
    now: () => now,
  });
  const listSent = async () =>
    (await messages.list(caller, { limit: 10, direction: "outbound" })).messages;

  return { db, objects, sent, provider, messages, replies, listSent };
}

describe("reply", () => {
  test("goes out from the address, in the same conversation, without the label", async () => {
    const { sent, replies } = await createContext();

    const reply = await replies.send(ali, caller, "m1", input);
    expect(reply).toMatchObject({ direction: "outbound", sentAt: now });
    expect(sent).toEqual([
      {
        from: "hello@ali.com",
        to: "sara@shop.test",
        subject: "Re: Is it open?",
        text: input.text,
        headers: { "In-Reply-To": "<2@shop.test>", References: "<1@shop.test> <2@shop.test>" },
      },
    ]);
  });

  test("is kept encrypted under Sent, as long as received mail, and not in the inbox", async () => {
    const { objects, messages, replies, listSent } = await createContext();
    const reply = await replies.send(ali, caller, "m1", input);

    expect((await listSent()).map(({ id }) => id)).toEqual([reply.id]);
    expect((await messages.list(caller, { limit: 10 })).messages.map(({ id }) => id)).toEqual([
      "m1",
    ]);
    expect(await messages.countUnread(caller)).toBe(1);
    expect(reply.expiresAt).toEqual(new Date(now.getTime() + 24 * 60 * 60 * 1000));

    const { content, email } = await messages.getWithContent(caller, reply.id);
    expect(content.text?.trim()).toBe(input.text);
    expect(email.subject).toBe("Re: Is it open?");
    const stored = await PostalMime.parse(objects.get(reply.storageKey) ?? "");
    expect(stored.text ?? "").not.toContain("Yes, it is");
  });

  test("answers Reply-To when the sender set one", async () => {
    const { sent, replies } = await createContext(["Reply-To: Support <help@shop.test>"]);
    await replies.send(ali, caller, "m1", input);
    expect(sent[0]?.to).toBe("help@shop.test");
  });

  test("is sent once, however often the button is pressed", async () => {
    const { sent, replies, listSent } = await createContext();
    const results = await Promise.all([
      replies.send(ali, caller, "m1", input),
      replies.send(ali, caller, "m1", input),
    ]);
    results.push(await replies.send(ali, caller, "m1", input));

    expect(new Set(results.map(({ id }) => id)).size).toBe(1);
    expect(sent).toHaveLength(1);
    expect(await listSent()).toHaveLength(1);
  });

  test("leaves nothing behind when it is refused, and can be tried again", async () => {
    const { sent, provider, objects, replies, listSent } = await createContext([], {
      maxPerDay: 1,
      maxSharedPerDay: null,
    });
    const { send } = provider;
    provider.send = () => Promise.reject(new EmailRefusedError("E_DAILY_LIMIT_EXCEEDED"));

    await expect(replies.send(ali, caller, "m1", input)).rejects.toMatchObject({
      code: "unavailable",
      message: "Today's sending limit is used up. Try again tomorrow.",
    });
    expect(await listSent()).toEqual([]);
    expect(objects.size).toBe(1);

    provider.send = send;
    expect((await replies.send(ali, caller, "m1", input)).sentAt).toEqual(now);
    expect(sent).toHaveLength(1);
  });

  test("is marked unconfirmed, and never sent again, when nobody knows if it left", async () => {
    const { sent, provider, replies, listSent } = await createContext();
    const { send } = provider;
    provider.send = () => Promise.reject(new Error("connection lost"));

    expect((await replies.send(ali, caller, "m1", input)).sentAt).toBeNull();
    provider.send = send;
    expect((await replies.send(ali, caller, "m1", input)).sentAt).toBeNull();
    expect(sent).toEqual([]);
    expect(await listSent()).toHaveLength(1);
  });

  test("stops at the daily limits, and the stricter one of shared domains", async () => {
    const own = await createContext([], { maxPerDay: 2, maxSharedPerDay: 1 });
    const send = (context: typeof own) =>
      context.replies.send(ali, caller, "m1", { ...input, id: crypto.randomUUID() });
    await send(own);
    await send(own);
    await expect(send(own)).rejects.toMatchObject({
      code: "quota_exceeded",
      message: "You can send 2 emails a day. Try again after midnight UTC.",
    });
    expect(own.sent).toHaveLength(2);
    expect(await own.listSent()).toHaveLength(2);

    const shared = await createContext(
      [],
      { maxPerDay: 2, maxSharedPerDay: 1 },
      { ...noSharedDomains, hostnames: new Set(["ali.com"]) },
    );
    await shared.db.insert(user).values({ id: "op", name: "Op", email: "op@example.com" });
    await shared.db.update(domain).set({ userId: "op" });
    await send(shared);
    await expect(send(shared)).rejects.toMatchObject({ code: "quota_exceeded" });
    expect(shared.sent).toHaveLength(1);
  });

  test("says why when sending is paused", async () => {
    const { db, sent, replies } = await createContext();
    await db.update(user).set({ sendingPausedReason: "complaints" });
    await expect(replies.send(ali, caller, "m1", input)).rejects.toThrow(
      "marked your mail as spam",
    );
    expect(sent).toEqual([]);
  });

  test("is refused for agents, other people, torched addresses and sent mail", async () => {
    const { db, sent, messages, replies } = await createContext();
    const reply = await replies.send(ali, caller, "m1", input);
    const next = { ...input, id: crypto.randomUUID() };
    const refused = { code: "invalid_state" };

    for (const agent of [
      { ...caller, apiKeyId: "key-1" },
      { ...caller, clientId: "app-1" },
    ]) {
      await expect(replies.send(ali, agent, "m1", next)).rejects.toMatchObject(refused);
    }
    await expect(
      replies.send({ ...ali, id: "sara" }, sessionCaller("sara"), "m1", next),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(replies.send(ali, caller, reply.id, next)).rejects.toMatchObject(refused);

    const { message: original, email } = await messages.getWithEmail(caller, "m1");
    expect(await replies.recipientFor(ali, caller, original, email)).toBe("sara@shop.test");
    await db
      .update(identity)
      .set({ status: "torched", torchedAt: now })
      .where(eq(identity.id, "identity-1"));
    expect(await replies.recipientFor(ali, caller, original, email)).toBeNull();
    await expect(replies.send(ali, caller, "m1", next)).rejects.toMatchObject(refused);
    expect(sent).toHaveLength(1);
    expect(await db.select().from(message)).toHaveLength(2);
  });
});
