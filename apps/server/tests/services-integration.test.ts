import { describe, expect, test } from "bun:test";

import { createInboundRouting } from "#inbound/routing";
import { runExpirationCleanup } from "#jobs/cleanup";
import { createDestinationCredentialStore } from "#modules/destination/credentials";
import { createDestinationService } from "#modules/destination/service";
import { createDomainService } from "#modules/domain/service";
import { createIdentityService } from "#modules/identity/service";
import { createNotificationService } from "#modules/notification/service";
import { sessionCaller } from "@nymveil/core";
import { notificationAttempt, destination, identity, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

const now = new Date("2026-08-30T12:00:00.000Z");

function encryptionKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function createSeededDb() {
  const db = await createTestDb();

  await db.insert(user).values({ id: "user-1", name: "Owner", email: "owner@example.com" });
  return db;
}

describe("server services integration", () => {
  test("verifies domains, creates identities, attaches destinations, and routes inbound mail", async () => {
    const db = await createSeededDb();
    let current = now;
    const credentials = createDestinationCredentialStore(db, encryptionKey());
    const domains = createDomainService(db, {
      routeMail: async () => null,
      messageBucket: { delete: async () => {} },
      resolveTxt: async () => ["verify-token-123456"],
      now: () => current,
      generateToken: () => "verify-token-123456",
    });
    let localPartIndex = 0;
    const identities = createIdentityService(db, {
      now: () => current,
      generateLocalPart: () => (localPartIndex++ === 0 ? "githubk7x2" : "githubk7x3"),
    });
    const destinations = createDestinationService(db, { credentials, now: () => current });
    const notifications = createNotificationService(db);

    const provisioned = await domains.create("user-1", "Example.COM.");
    expect(provisioned.domain.status).toBe("pending");

    const verified = await domains.verify("user-1", provisioned.domain.id);
    expect(verified.status).toBe("verified");

    const createdIdentity = await identities.create(sessionCaller("user-1"), {
      domainId: verified.id,
      label: "GitHub",
      expiresAt: "2026-08-30T13:00:00.000Z",
    });
    expect(createdIdentity.address).toBe("githubk7x2@example.com");

    const permanentIdentity = await identities.create(sessionCaller("user-1"), {
      domainId: verified.id,
      label: "Permanent",
      expiresAt: null,
    });

    // Every new identity is attached to the user's single, system-managed inbox.
    const [inbox, ...others] = await destinations.list("user-1");
    expect(inbox).toMatchObject({ provider: "inbox", label: "Inbox" });
    expect(others).toHaveLength(0);
    if (!inbox) throw new Error("inbox missing");
    await expect(destinations.delete("user-1", inbox.id)).rejects.toThrow("cannot be deleted");

    const routing = createInboundRouting(db, { now: () => current });
    const accepted = await routing.route({ recipient: "GitHubK7X2@example.com" });
    expect(accepted).toMatchObject({ accepted: true, destinations: [{ id: inbox.id }] });

    await db.insert(notificationAttempt).values({
      id: "attempt-1",
      notificationKey: "msg-1:dash",
      userId: "user-1",
      identityId: permanentIdentity.id,
      destinationId: inbox.id,
      provider: "inbox",
      status: "succeeded",
      attemptedAt: current,
      completedAt: current,
    });
    expect(await notifications.listRecentAttempts("user-1", 10)).toHaveLength(1);

    // Once expired, the identity gets no mail and cleanup deletes it.
    current = new Date("2026-10-01T12:00:00.000Z");
    expect(await routing.route({ recipient: createdIdentity.address })).toEqual({
      accepted: false,
      reason: "identity_expired",
    });

    const firstCleanup = await runExpirationCleanup(
      { db, messageBucket: { delete: async () => {} } },
      { now: () => current },
    );
    expect(firstCleanup).toEqual({
      expiredIdentityCount: 1,
      deletedIdentityCount: 1,
      deletedNotificationAttemptCount: 1,
      deletedMessageCount: 0,
      deletedApiKeyCount: 0,
      deletedRefreshTokenCount: 0,
      deletedOauthClientCount: 0,
      deletedUsageCounterCount: 0,
    });
    expect(await db.select().from(identity)).toHaveLength(1);
    expect(await db.select().from(destination)).toHaveLength(1);
  });
});
