import { describe, expect, mock, test } from "bun:test";

import { eq } from "drizzle-orm";

import { encodeUtf8, importAesGcmKey, packSealedBox, seal } from "#lib/crypto";
import { NymveilError, sessionCaller } from "@nymveil/core";
import { apiKey, domain, identity, message, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

import { createMessageService, type MessageBucket } from "./service";

const now = new Date("2026-12-01T12:00:00.000Z");
const day = 24 * 60 * 60 * 1000;

const rawEmail = [
  "From: Shop <orders@shop.test>",
  "To: shop@example.com",
  "Subject: Your order",
  "Content-Type: multipart/related; boundary=rel",
  "",
  "--rel",
  "Content-Type: multipart/alternative; boundary=alt",
  "",
  "--alt",
  "Content-Type: text/plain; charset=utf-8",
  "",
  "Your order shipped. Your verification code is 482913.",
  "--alt",
  "Content-Type: text/html; charset=utf-8",
  "",
  '<p onclick="x()">Your order shipped.</p><img src="cid:logo@shop"><img src="https://track.test/p.gif">',
  "--alt--",
  "--rel",
  "Content-Type: image/png",
  "Content-ID: <logo@shop>",
  "Content-Disposition: inline",
  "Content-Transfer-Encoding: base64",
  "",
  "iVBORw0KGgo=",
  "--rel",
  "Content-Type: application/pdf",
  'Content-Disposition: attachment; filename="invoice.pdf"',
  "Content-Transfer-Encoding: base64",
  "",
  "JVBERi0=",
  "--rel--",
  "",
].join("\r\n");

function createFakeBucket() {
  const objects = new Map<string, Uint8Array>();
  const bucket: MessageBucket = {
    async get(key) {
      const value = objects.get(key);
      return value ? { arrayBuffer: async () => new Uint8Array(value).buffer } : null;
    },
    async delete(keys) {
      for (const key of [keys].flat()) objects.delete(key);
    },
  };
  return { bucket, objects };
}

async function createContext() {
  const db = await createTestDb();
  const keyBytes = crypto.getRandomValues(new Uint8Array(32));
  const key = await importAesGcmKey(keyBytes);
  const { bucket, objects } = createFakeBucket();

  for (const userId of ["user-1", "user-2"]) {
    await db.insert(user).values({ id: userId, name: userId, email: `${userId}@example.com` });
    await db.insert(domain).values({
      id: `domain-${userId}`,
      userId,
      hostname: `${userId}.example.com`,
      status: "verified",
    });
  }
  for (const [id, userId] of [
    ["identity-1", "user-1"],
    ["identity-2", "user-1"],
    ["identity-3", "user-2"],
  ] as const) {
    await db.insert(identity).values({
      id,
      userId,
      domainId: `domain-${userId}`,
      localPart: id,
      address: `${id}@${userId}.example.com`,
      label: id,
    });
  }

  async function addMessage(
    id: string,
    overrides: { userId?: string; identityId?: string; createdAt?: Date; expiresAt?: Date } = {},
  ) {
    const storageKey = `messages/${overrides.userId ?? "user-1"}/${id}.eml`;
    objects.set(storageKey, packSealedBox(await seal(key, encodeUtf8(rawEmail))));
    await db.insert(message).values({
      id,
      userId: overrides.userId ?? "user-1",
      identityId: overrides.identityId ?? "identity-1",
      direction: "inbound",
      dedupeKey: `dedupe-${id}`,
      fromAddress: "orders@shop.test",
      toAddresses: ["shop@example.com"],
      subject: "Your order",
      sizeBytes: rawEmail.length,
      attachmentCount: 2,
      storageKey,
      createdAt: overrides.createdAt ?? now,
      updatedAt: overrides.createdAt ?? now,
      expiresAt: overrides.expiresAt ?? new Date(now.getTime() + 30 * day),
    });
  }

  const fetchImages = mock(async (urls: string[]) => {
    return new Map(urls.map((url) => [url, "data:image/gif;base64,R0lG"]));
  });
  const service = createMessageService(db, {
    bucket,
    fetchImages,
    encryptionKey: btoa(String.fromCharCode(...keyBytes)),
    now: () => now,
  });

  return { db, service, objects, addMessage, fetchImages };
}

describe("message service", () => {
  test("lists only the caller's unexpired messages, newest first, in pages", async () => {
    const context = await createContext();
    for (let index = 0; index < 3; index += 1) {
      await context.addMessage(`m${index}`, { createdAt: new Date(now.getTime() - index * 1000) });
    }
    await context.addMessage("expired", { expiresAt: new Date(now.getTime() - 1) });
    await context.addMessage("foreign", { userId: "user-2", identityId: "identity-3" });

    const first = await context.service.list(sessionCaller("user-1"), { limit: 2 });
    expect(first.messages.map((row) => row.id)).toEqual(["m0", "m1"]);
    expect(first.nextCursor).not.toBeNull();

    const second = await context.service.list(sessionCaller("user-1"), {
      limit: 2,
      cursor: first.nextCursor ?? undefined,
    });
    expect(second.messages.map((row) => row.id)).toEqual(["m2"]);
    expect(second.nextCursor).toBeNull();
  });

  test("filters by identity and ignores identities the caller does not own", async () => {
    const context = await createContext();
    await context.addMessage("a", { identityId: "identity-1" });
    await context.addMessage("b", { identityId: "identity-2" });
    await context.addMessage("c", { userId: "user-2", identityId: "identity-3" });

    const own = await context.service.list(sessionCaller("user-1"), {
      identityId: "identity-2",
      limit: 10,
    });
    expect(own.messages.map((row) => row.id)).toEqual(["b"]);

    const foreign = await context.service.list(sessionCaller("user-1"), {
      identityId: "identity-3",
      limit: 10,
    });
    expect(foreign.messages).toEqual([]);
  });

  test("filters and counts unread messages", async () => {
    const context = await createContext();
    const caller = sessionCaller("user-1");
    await context.addMessage("read");
    await context.addMessage("unread", { identityId: "identity-2" });
    await context.addMessage("expired", { expiresAt: new Date(now.getTime() - 1) });
    await context.addMessage("foreign", { userId: "user-2", identityId: "identity-3" });
    await context.service.update(caller, "read", { read: true });

    const page = await context.service.list(caller, { unread: true, limit: 10 });
    expect(page.messages.map((row) => row.id)).toEqual(["unread"]);
    expect(await context.service.countUnread(caller)).toBe(1);
    expect(await context.service.countUnread(caller, "identity-1")).toBe(0);
    expect(await context.service.countUnread(caller, "identity-3")).toBe(0);
  });

  test("searches sender, subject and preview for every word", async () => {
    const context = await createContext();
    const caller = sessionCaller("user-1");
    await context.addMessage("order");
    await context.addMessage("sale");
    await context.addMessage("foreign", { userId: "user-2", identityId: "identity-3" });
    await context.db
      .update(message)
      .set({ subject: "50% off", preview: "Ends Friday" })
      .where(eq(message.id, "sale"));
    const search = async (q: string) =>
      (await context.service.list(caller, { q, limit: 10 })).messages.map((row) => row.id);

    expect(await search("YOUR shop.test")).toEqual(["order"]);
    expect(await search("friday 50%")).toEqual(["sale"]);
    expect(await search("your friday")).toEqual([]);
    expect(await search("%")).toEqual(["sale"]);
    expect(await search("_")).toEqual([]);
    expect(await search("x".repeat(60))).toEqual([]);
    expect(await search(" ")).toHaveLength(2);
  });

  test("narrows a search with filters", async () => {
    const context = await createContext();
    const caller = sessionCaller("user-1");
    await context.addMessage("old", { createdAt: new Date("2026-11-01T00:00:00.000Z") });
    await context.addMessage("new", { identityId: "identity-2" });
    await context.addMessage("foreign", { userId: "user-2", identityId: "identity-3" });
    await context.db
      .update(message)
      .set({ fromAddress: "hi@news.test", subject: null, attachmentCount: 0 })
      .where(eq(message.id, "new"));
    await context.service.update(caller, "old", { read: true });
    const search = async (q: string) =>
      (await context.service.list(caller, { q, limit: 10 })).messages.map((row) => row.id);

    expect(await search("from:NEWS")).toEqual(["new"]);
    expect(await search("to:identity-2@")).toEqual(["new"]);
    expect(await search("to:identity-3")).toEqual([]);
    expect(await search('subject:"your order"')).toEqual(["old"]);
    expect(await search("is:unread")).toEqual(["new"]);
    expect(await search("is:read")).toEqual(["old"]);
    expect(await search("has:attachment")).toEqual(["old"]);
    expect(await search("after:2026-11-01")).toEqual(["new", "old"]);
    expect(await search("before:2026-11-01")).toEqual([]);
    expect(await search("before:2026-11-02 order")).toEqual(["old"]);
    expect(await search("from:news has:attachment")).toEqual([]);
  });

  test("an own-scoped key sees only mail for identities it created", async () => {
    const context = await createContext();
    await context.db.insert(apiKey).values({
      id: "key-1",
      userId: "user-1",
      name: "Agent",
      start: "nv_abcdef",
      keyHash: "hash-1",
      scope: "own",
    });
    await context.db
      .update(identity)
      .set({ createdByApiKeyId: "key-1" })
      .where(eq(identity.id, "identity-2"));
    await context.addMessage("human", { identityId: "identity-1" });
    await context.addMessage("agent", { identityId: "identity-2" });
    const agent = { userId: "user-1", apiKeyId: "key-1", clientId: null, ownIdentitiesOnly: true };

    const page = await context.service.list(agent, { limit: 10 });
    expect(page.messages.map((row) => row.id)).toEqual(["agent"]);
    await expect(context.service.getWithContent(agent, "human")).rejects.toMatchObject({
      code: "not_found",
    });
  });

  test("rejects a tampered cursor", async () => {
    const context = await createContext();
    await expect(
      context.service.list(sessionCaller("user-1"), { limit: 10, cursor: "not-a-cursor" }),
    ).rejects.toBeInstanceOf(NymveilError);
  });

  test("decrypts content, sanitizes HTML, and inlines cid images", async () => {
    const context = await createContext();
    await context.addMessage("m1");

    const { message: record, content } = await context.service.getWithContent(
      sessionCaller("user-1"),
      "m1",
    );

    expect(record.id).toBe("m1");
    expect(content.text?.trim()).toBe("Your order shipped. Your verification code is 482913.");
    expect(content.verification).toEqual({ code: "482913", links: [] });
    expect(content.html).toContain("<p>Your order shipped.</p>");
    expect(content.html).toContain('src="data:image/png;base64,iVBORw0KGgo="');
    expect(content.html).not.toContain("track.test");
    expect(content.blockedRemoteContent).toBe(1);
    expect(content.attachments).toEqual([
      { index: 0, filename: null, mimeType: "image/png", sizeBytes: 8, inline: true },
      {
        index: 1,
        filename: "invoice.pdf",
        mimeType: "application/pdf",
        sizeBytes: 5,
        inline: false,
      },
    ]);
  });

  test("loads remote images only on request, and only for the owner", async () => {
    const context = await createContext();
    await context.addMessage("m1");
    await context.addMessage("foreign", { userId: "user-2", identityId: "identity-3" });
    const caller = sessionCaller("user-1");

    await context.service.getWithContent(caller, "m1");
    await expect(context.service.getHtmlWithImages(caller, "foreign")).rejects.toMatchObject({
      code: "not_found",
    });
    expect(context.fetchImages).not.toHaveBeenCalled();

    const { html, blockedRemoteContent } = await context.service.getHtmlWithImages(caller, "m1");
    expect(context.fetchImages.mock.calls).toEqual([[["https://track.test/p.gif"]]]);
    expect(html).toContain('src="data:image/gif;base64,R0lG"');
    expect(html).toContain('src="data:image/png;base64,iVBORw0KGgo="');
    expect(html).not.toContain("track.test");
    expect(blockedRemoteContent).toBe(0);
  });

  test("returns an attachment's bytes by index, only to callers who can see the message", async () => {
    const context = await createContext();
    await context.addMessage("m1");
    await context.addMessage("foreign", { userId: "user-2", identityId: "identity-3" });
    const caller = sessionCaller("user-1");

    const attachment = await context.service.getAttachment(caller, "m1", 1);
    expect(attachment.filename).toBe("invoice.pdf");
    expect(attachment.mimeType).toBe("application/pdf");
    expect(attachment.bytes.byteLength).toBe(5);

    await expect(context.service.getAttachment(caller, "m1", 2)).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(context.service.getAttachment(caller, "foreign", 0)).rejects.toMatchObject({
      code: "not_found",
    });
  });

  test("hides other users' and expired messages behind the same not-found error", async () => {
    const context = await createContext();
    await context.addMessage("foreign", { userId: "user-2", identityId: "identity-3" });
    await context.addMessage("expired", { expiresAt: new Date(now.getTime() - 1) });

    for (const id of ["foreign", "expired", "missing"]) {
      await expect(
        context.service.getWithContent(sessionCaller("user-1"), id),
      ).rejects.toMatchObject({
        code: "not_found",
      });
    }
  });

  test("reports unavailable content when the object is missing", async () => {
    const context = await createContext();
    await context.addMessage("m1");
    context.objects.clear();

    await expect(
      context.service.getWithContent(sessionCaller("user-1"), "m1"),
    ).rejects.toMatchObject({
      code: "unavailable",
    });
  });

  test("marks read and unread, keeping the first read time", async () => {
    const context = await createContext();
    await context.addMessage("m1");

    const read = await context.service.update(sessionCaller("user-1"), "m1", { read: true });
    expect(read.readAt).toEqual(now);

    const unread = await context.service.update(sessionCaller("user-1"), "m1", { read: false });
    expect(unread.readAt).toBeNull();

    await expect(
      context.service.update(sessionCaller("user-2"), "m1", { read: true }),
    ).rejects.toMatchObject({
      code: "not_found",
    });
  });

  test("deletes the stored object and the row", async () => {
    const context = await createContext();
    await context.addMessage("m1");

    await expect(context.service.delete(sessionCaller("user-2"), "m1")).rejects.toMatchObject({
      code: "not_found",
    });
    await context.service.delete(sessionCaller("user-1"), "m1");

    expect(context.objects.size).toBe(0);
    expect(await context.db.select().from(message)).toHaveLength(0);
  });
});
