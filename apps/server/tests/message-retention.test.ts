import { describe, expect, test } from "bun:test";

import { createInboundMessageStore } from "#inbound/messages";
import { encodeUtf8 } from "#lib/crypto";
import { createApiKeyService } from "#modules/api-key/service";
import { createIdentityService } from "#modules/identity/service";
import { sessionCaller } from "@nymveil/core";
import { domain, message, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

const HOUR_MS = 60 * 60 * 1000;
const receivedAt = new Date("2026-12-01T12:00:00.000Z");

async function createContext() {
  const db = await createTestDb();
  await db.insert(user).values({ id: "user-1", name: "Owner", email: "owner@example.com" });
  await db.insert(domain).values({
    id: "domain-1",
    userId: "user-1",
    hostname: "example.com",
    status: "verified",
  });
  const identities = createIdentityService(db);
  const key = crypto.getRandomValues(new Uint8Array(32));
  const store = createInboundMessageStore({
    db,
    bucket: { put: async () => null },
    encryptionKey: btoa(String.fromCharCode(...key)),
  });
  return { db, identities, store, apiKeys: createApiKeyService(db) };
}

function receive(
  store: ReturnType<typeof createInboundMessageStore>,
  record: { id: string; userId: string; messageRetentionHours: number },
) {
  return store.save({
    eventId: `<${record.id}@test>`,
    userId: record.userId,
    identityId: record.id,
    messageRetentionHours: record.messageRetentionHours,
    receivedAt,
    email: {
      raw: encodeUtf8("Subject: Code\r\n\r\n123456"),
      from: "noreply@service.test",
      to: ["x@example.com"],
      subject: "Code",
      messageId: null,
      inReplyTo: null,
      preview: "123456",
      verificationCode: "123456",
      attachmentCount: 0,
    },
  });
}

describe("per-identity message retention", () => {
  test("identities made by API keys keep mail for a day, people's for 30 days", async () => {
    const { identities, apiKeys } = await createContext();
    const { key } = await apiKeys.create("user-1", {
      name: "A",
      scope: "own",
      expiresInDays: null,
    });
    const agent = (await apiKeys.authenticate(key))?.caller;
    if (!agent) throw new Error("key did not authenticate");

    const fromAgent = await identities.create(agent, { domainId: "domain-1", label: "Agent" });
    const fromHuman = await identities.create(sessionCaller("user-1"), {
      domainId: "domain-1",
      label: "Human",
    });
    const custom = await identities.create(agent, {
      domainId: "domain-1",
      label: "Custom",
      messageRetentionHours: 72,
    });

    expect(fromAgent.messageRetentionHours).toBe(24);
    expect(fromHuman.messageRetentionHours).toBe(720);
    expect(custom.messageRetentionHours).toBe(72);
  });

  test("mail expires by its identity's setting, and changing it moves stored mail", async () => {
    const { db, identities, store } = await createContext();
    const human = sessionCaller("user-1");
    const record = await identities.create(human, {
      domainId: "domain-1",
      label: "Shop",
      messageRetentionHours: 48,
    });

    await receive(store, record);
    const [stored] = await db.select().from(message);
    expect(stored?.expiresAt.getTime()).toBe(receivedAt.getTime() + 48 * HOUR_MS);

    await identities.update(human, record.id, { messageRetentionHours: 1 });
    const [moved] = await db.select().from(message);
    expect(moved?.expiresAt.getTime()).toBe(receivedAt.getTime() + HOUR_MS);
  });
});
